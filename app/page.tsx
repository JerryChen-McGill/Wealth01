"use client";

import { useMemo, useState } from "react";

type Currency = "CNY" | "USD";
type InvestmentMode = "auto" | "manual" | "lump";
type CrashChoice = "hold" | "buy" | "sell";

const frequencies = [
  { label: "每年", short: "年", periods: 1 },
  { label: "每季度", short: "季", periods: 4 },
  { label: "每月", short: "月", periods: 12 },
  { label: "每周", short: "周", periods: 52 },
];

const assetClasses = [
  { name: "现金", example: "不计利息的闲置资金", mu: 0, sigma: 0, color: "#c9c3b6" },
  { name: "银行存款", example: "示意年化 3%", mu: 3, sigma: 1, color: "#9da99f" },
  { name: "债券", example: "高质量债券组合", mu: 5, sigma: 6, color: "#789287" },
  { name: "宽基指数", example: "如标普 500", mu: 10, sigma: 18, color: "#2f6b59" },
  { name: "成长指数", example: "如纳斯达克 100", mu: 11, sigma: 25, color: "#c99443" },
  { name: "个股", example: "风险高度集中", mu: 10, sigma: 45, color: "#a34d3c" },
];

const allocationPresets = {
  cash: { label: "全部现金", note: "100% 现金 · 0% 年化", weights: [100, 0, 0, 0, 0, 0] },
  deposit: { label: "极端保守", note: "100% 银行存款 · 3% 年化", weights: [0, 100, 0, 0, 0, 0] },
  defensive: { label: "保守型", note: "存款 70% · 债券 25% · 宽基 5%", weights: [0, 70, 25, 5, 0, 0] },
  steady: { label: "稳重型", note: "存款 40% · 债券 40% · 宽基 20%", weights: [0, 40, 40, 20, 0, 0] },
  balanced: { label: "平衡型", note: "存款 10% · 债券 25% · 宽基 65%", weights: [0, 10, 25, 65, 0, 0] },
  core: { label: "宽基为核", note: "债券 10% · 宽基 90%", weights: [0, 0, 10, 90, 0, 0] },
  growth: { label: "成长型", note: "宽基 40% · 成长 60%", weights: [0, 0, 0, 40, 60, 0] },
  aggressive: { label: "激进成长", note: "100% 成长指数 · 11% 年化", weights: [0, 0, 0, 0, 100, 0] },
  adventure: { label: "极端冒险", note: "宽基 20% · 成长 50% · 个股 30%", weights: [0, 0, 0, 20, 50, 30] },
  diy: { label: "自己配比", note: "拖动六类资产，合计始终为 100%", weights: null },
} as const;

type PresetKey = keyof typeof allocationPresets;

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

function SliderField({ label, value, min, max, step, suffix, onChange, onFocus = () => {}, disabled = false }: { label: string; value: number; min: number; max: number; step: number; suffix: string; onChange: (value: number) => void; onFocus?: () => void; disabled?: boolean }) {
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
        if (index === 5 && random() < 0.03) annual = -1;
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
  const [weights, setWeights] = useState([0, 0, 10, 90, 0, 0]);
  const [preset, setPreset] = useState<PresetKey>("core");
  const [emergency, setEmergency] = useState(6);
  const [crash, setCrash] = useState<CrashChoice>("hold");
  const [inflation, setInflation] = useState(3);
  const [fee, setFee] = useState(0.2);
  const [annualSpend, setAnnualSpend] = useState(120000);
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
  const riskScore = Math.min(100, Math.max(0, Math.round(weightedVolatility * 2.15 + weights[5] * 0.35 + (investmentMode === "manual" ? 8 : 0) - emergency * 1.2)));
  const riskLabel = riskScore < 28 ? "较低" : riskScore < 50 ? "适中" : riskScore < 72 ? "较高" : "很高";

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
    const milestone = fireYear && fireYear <= years ? [fireYear] : [];
    const rows = [...new Set([...points, ...milestone])].sort((a, b) => a - b).map((year) => {
      const value = projectWealth(investmentMode, initial, contribution, year, freq.periods, netRate, manualAnnual);
      const paid = investmentMode === "auto" ? initial + contribution * year * freq.periods : investmentMode === "manual" ? initial + manualAnnual * 0.82 * year : initial;
      return { year, value, paid };
    });
    return rows;
  }, [years, investmentMode, initial, contribution, freq.periods, netRate, manualAnnual, fireYear]);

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
  };

  const updateWeight = (index: number, nextValue: number) => {
    setPreset("diy");
    setWeights((current) => {
      const clamped = Math.min(100, Math.max(0, nextValue));
      const otherTotal = current.reduce((sum, value, i) => i === index ? sum : sum + value, 0);
      const remaining = 100 - clamped;
      const next = current.map((value, i) => {
        if (i === index) return clamped;
        return otherTotal > 0 ? Math.round(value / otherTotal * remaining) : Math.floor(remaining / (assetClasses.length - 1));
      });
      const diff = 100 - next.reduce((sum, value) => sum + value, 0);
      const adjustIndex = index === 0 ? 1 : 0;
      next[adjustIndex] += diff;
      return next;
    });
  };

  const spendPosition = Math.round(Math.pow((annualSpend - 2000) / 198000, 1 / 2.35) * 1000);
  const setSpendFromPosition = (position: number) => setAnnualSpend(Math.round((2000 + 198000 * Math.pow(position / 1000, 2.35)) / 1000) * 1000);
  const chartMax = Math.max(...chart.map((point) => point.value), fireTarget * 1.08, 1);
  const axisDivisor = chartMax >= 100000000 ? 100000000 : chartMax >= 10000 ? 10000 : 1;
  const axisUnit = chartMax >= 100000000 ? "亿元" : chartMax >= 10000 ? (currency === "CNY" ? "万元" : "万美元") : (currency === "CNY" ? "元" : "美元");
  const formatAxis = (value: number) => (value / axisDivisor).toLocaleString("zh-CN", { maximumFractionDigits: 1 });
  const reachesTargetInHorizon = fireYear !== null && fireYear <= years;
  const forecastPosition = reachesTargetInHorizon ? 100 : Math.min(100, Math.max(0, result / Math.max(fireTarget, 1) * 100));
  const targetPosition = reachesTargetInHorizon ? fireYear / years * 100 : 100;
  const fillPosition = reachesTargetInHorizon ? 100 : forecastPosition;
  const goalDelta = result - fireTarget;
  const targetLinePosition = Math.min(92, fireTarget / chartMax * 100);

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
          <details className="config-details">
            <summary><span>投资期限</span><b>{ageLock ? `${currentAge} → ${endAge} 岁` : `${years} 年`}</b></summary>
            <div className="details-body">
              <SliderField label="投资年限" value={years} min={1} max={60} step={1} suffix="年" disabled={ageLock} onChange={setYears} />
              <div className="age-config compact-age">
                <label>现在年龄<input type="number" min="18" max="79" value={currentAge} onChange={(event) => updateAges(Number(event.target.value), endAge)} /></label>
                <label>希望财务自由的年龄<input type="number" min="19" max="90" value={endAge} onChange={(event) => updateAges(currentAge, Number(event.target.value))} /></label>
                <button className={ageLock ? "selected" : ""} onClick={toggleAgeLock}>{ageLock ? "已按年龄锁定" : "按年龄锁定年限"}</button>
              </div>
            </div>
          </details>

          <details className="config-details">
            <summary><span>投入方式</span><b>{investmentMode === "auto" ? "自动定投" : investmentMode === "manual" ? "看行情投资" : "一次性投入"}</b></summary>
            <div className="details-body">
              <div className="choice-row">
                <button className={investmentMode === "auto" ? "selected" : ""} onClick={() => setInvestmentMode("auto")}>自动定投</button>
                <button className={investmentMode === "manual" ? "selected" : ""} onClick={() => setInvestmentMode("manual")}>看行情投资</button>
                <details className="inline-help"><summary aria-label="查看看行情投资的风险说明">?</summary><p>等待行情、追涨杀跌和现金闲置都可能让实际结果偏离计划。模型按每年可投资金额的 82% 实际入场，示意择时带来的不稳定与现金拖累。</p></details>
                <button className={investmentMode === "lump" ? "selected" : ""} onClick={() => setInvestmentMode("lump")}>一次性投入</button>
              </div>
              <p className="mode-note">{investmentMode === "auto" ? "按固定周期投入，使用标准期末定投模型。" : investmentMode === "manual" ? "模型按年度不规则投入，并计入等待行情造成的现金拖累。" : "只让起投资金复利增长，不再追加本金。"}</p>
            </div>
          </details>

          <details className="config-details">
            <summary><span>起投资金</span><b>{formatMoney(initial, currency)}</b></summary>
            <div className="details-body"><SliderField label="当前可用于长期投资的资金" value={initial} min={0} max={1000000} step={10000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setInitial} /></div>
          </details>

          {investmentMode === "auto" && <details className="config-details">
            <summary><span>定投频率与金额</span><b>{freq.label} · {formatMoney(contribution, currency)}</b></summary>
            <div className="details-body">
              <div className="slider-field">
                <div className="slider-head"><label>定投频率</label><strong>{freq.label}</strong></div>
                <input className="range" aria-label="定投频率" type="range" min={0} max={3} step={1} value={frequencyIndex} style={{ "--range-progress": `${frequencyIndex / 3 * 100}%` } as React.CSSProperties} onChange={(event) => setFrequencyIndex(Number(event.target.value))} />
                <div className="frequency-labels">{frequencies.map((item, index) => <span className={index === frequencyIndex ? "active" : ""} key={item.label}>{item.label}</span>)}</div>
              </div>
              <SliderField label={`每${freq.short}定投`} value={contribution} min={0} max={50000} step={500} suffix={currency === "CNY" ? "元" : "美元"} onChange={setContribution} />
              <details className="nested-details">
                <summary>用月收入与储蓄率计算</summary>
                <SliderField label="月收入" value={monthlyIncome} min={2000} max={100000} step={1000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setMonthlyIncome} />
                <SliderField label="基础储蓄率" value={savingsRate} min={5} max={80} step={1} suffix="%" onChange={setSavingsRate} />
                <button className="apply-income" onClick={() => setContribution(Math.round((monthlyIncome * 12 * savingsRate / 100 / freq.periods) / 100) * 100)}>采用建议：每{freq.short} {formatMoney(monthlyIncome * 12 * savingsRate / 100 / freq.periods, currency)}</button>
              </details>
            </div>
          </details>}

          {investmentMode === "manual" && <details className="config-details">
            <summary><span>可投入现金流</span><b>每年约 {formatMoney(manualAnnual, currency)}</b></summary>
            <div className="details-body">
              <SliderField label="月收入" value={monthlyIncome} min={2000} max={100000} step={1000} suffix={currency === "CNY" ? "元" : "美元"} onChange={setMonthlyIncome} />
              <SliderField label="基础储蓄率" value={savingsRate} min={5} max={80} step={1} suffix="%" onChange={setSavingsRate} />
            </div>
          </details>}

          <details className="config-details allocation-config">
            <summary><span>资产配置</span><b>{allocationPresets[preset].label} · {annualReturn.toFixed(1)}%</b></summary>
            <div className="details-body">
              <div className="preset-grid">{(Object.keys(allocationPresets) as PresetKey[]).map((key) => <button key={key} className={preset === key ? "selected" : ""} onClick={() => applyPreset(key)}><strong>{allocationPresets[key].label}</strong><span>{allocationPresets[key].note}</span></button>)}</div>
              <div className="derived-return">
                <div><span>组合预期年化</span><strong>{annualReturn.toFixed(1)}%</strong></div>
                <input className="range" aria-label="由资产配置计算的预期年化收益" aria-readonly="true" type="range" min="0" max="11" step="0.1" value={annualReturn} style={{ "--range-progress": `${annualReturn / 11 * 100}%` } as React.CSSProperties} readOnly />
                <p>该数值由下方资产权重自动计算，不能单独许愿调整。</p>
              </div>
              <div className="allocation-sliders">{assetClasses.map((asset, index) => <div className="allocation-row" key={asset.name}>
                <div><span className="asset-dot" style={{ background: asset.color }}></span><strong>{asset.name}</strong><em>{asset.example}</em></div>
                <input className="range" aria-label={`${asset.name}配置比例`} type="range" min="0" max="100" step="5" value={weights[index]} style={{ "--range-progress": `${weights[index]}%` } as React.CSSProperties} onChange={(event) => updateWeight(index, Number(event.target.value))} />
                <b>{weights[index]}%</b>
              </div>)}</div>
              <p className="assumption-note">教育性假设：现金 0%/0% 波动、银行存款 3%/1%、债券 5%/6%、宽基 10%/18%、成长 11%/25%、个股 10%/45%。个股另含年度永久损失风险。</p>
            </div>
          </details>

          <details className="config-details">
            <summary><span>风险缓冲与市场行为</span><b>风险 {riskLabel}</b></summary>
            <div className="details-body">
              <SliderField label="应急金" value={emergency} min={0} max={24} step={1} suffix="个月" onChange={setEmergency} />
              <fieldset className="mini-choice"><legend>市场突然下跌 25% 时</legend><div className="choice-row"><button className={crash === "hold" ? "selected" : ""} onClick={() => setCrash("hold")}>继续持有</button><button className={crash === "buy" ? "selected" : ""} onClick={() => setCrash("buy")}>继续并加投</button><button className={crash === "sell" ? "selected" : ""} onClick={() => setCrash("sell")}>卖出观望</button></div></fieldset>
            </div>
          </details>

          <details className="config-details">
            <summary><span>通胀与费用</span><b>{inflation}% / {fee}%</b></summary>
            <div className="advanced-grid"><label>通胀率 <input type="number" min="0" max="10" step="0.1" value={inflation} onChange={(event) => setInflation(Number(event.target.value))} />%</label><label>年费率 <input type="number" min="0" max="5" step="0.1" value={fee} onChange={(event) => setFee(Number(event.target.value))} />%</label></div>
          </details>

          <details className="config-details">
            <summary><span>4% 法则 · 当前年支出</span><b>{formatMoney(annualSpend, currency)}</b></summary>
            <div className="details-body spend-control-left">
              <div className="spend-value"><input aria-label="当前年支出精确数值" type="number" min="2000" max="200000" step="1000" value={annualSpend} onChange={(event) => setAnnualSpend(Math.min(200000, Math.max(2000, Number(event.target.value))))} /><span>{currency === "CNY" ? "元" : "美元"}</span></div>
              <input className="range spend-range" aria-label="非线性当前年支出" type="range" min="0" max="1000" step="1" value={spendPosition} style={{ "--range-progress": `${spendPosition / 10}%` } as React.CSSProperties} onChange={(event) => setSpendFromPosition(Number(event.target.value))} />
              <div className="range-scale"><span>2,000</span><span>高支出区间变化更快</span><span>200,000</span></div>
              <p className="mode-note">自由目标约为当前年支出的 25 倍，并按通胀同步增长。</p>
            </div>
          </details>
        </div>

        <div className="calculator-result" aria-live="polite">
          <div className="viz-overview">
            <section className="freedom-card viz-card" aria-labelledby="freedom-title">
              <div className="viz-card-head">
                <h3 id="freedom-title">财富自由进度</h3>
                <span className="progress-badge">完成 {Math.round(progress)}%</span>
              </div>
              <div className="freedom-rail" style={{ "--forecast-position": `${forecastPosition}%`, "--target-position": `${targetPosition}%`, "--fill-position": `${fillPosition}%` } as React.CSSProperties}>
                <div className="rail-track"><i></i></div>
                <div className="rail-node rail-start"><b></b><span>现在</span></div>
                <div className={`rail-node rail-forecast${forecastPosition > 72 ? " align-right" : forecastPosition < 28 ? " align-left" : ""}`}><b></b><span>{years} 年预计财富<strong>{formatMoney(result, currency, true)}</strong></span></div>
                <div className={`rail-node rail-target${targetPosition > 72 ? " align-right" : targetPosition < 28 ? " align-left" : ""}`}><b></b><span>{reachesTargetInHorizon ? `${fireYear} 年达到自由目标` : "自由目标"}<strong>{formatMoney(fireTarget, currency, true)}</strong></span></div>
              </div>
              <div className="freedom-foot"><span>按今天购买力 <b>{formatMoney(realValue, currency, true)}</b></span><span>{goalDelta >= 0 ? "超出目标" : "距离目标"} <b>{formatMoney(Math.abs(goalDelta), currency, true)}</b></span><span>{fireYear ? `预计第 ${fireYear} 年达成` : "当前路径 70 年内尚未达成"}</span></div>
            </section>

            <section className="risk-card viz-card" aria-labelledby="risk-title">
              <div className="risk-title"><h3 id="risk-title">综合风险指数</h3></div>
              <div className="risk-gauge" style={{ "--risk-angle": `${-90 + riskScore * 1.8}deg` } as React.CSSProperties} aria-hidden="true"><div className="gauge-arc"></div><i></i><b></b></div>
              <strong className="risk-score">{riskScore}</strong>
              <span className="risk-pill">{riskLabel}</span>
              <p>已综合配置波动、集中度、投入行为与应急金。</p>
            </section>
          </div>

          <section className="wealth-card viz-card" aria-labelledby="wealth-path-title">
            <div className="wealth-card-head">
              <div><h3 id="wealth-path-title">财富增长路径 <small>单位：{axisUnit}</small></h3></div>
              <div className="wealth-legend"><span><i className="growth-dot"></i>复利增长 <b>{formatMoney(growth, currency, true)}</b></span><span><i className="paid-dot"></i>本金投入 <b>{formatMoney(principal, currency, true)}</b></span></div>
            </div>
            <div className="wealth-chart" role="img" aria-label={`财富从第 1 年增长到第 ${years} 年，绿色为投入，金色为复利收益`}>
              <div className="chart-grid"><i></i><i></i><i></i><i></i></div>
              <div className="y-axis"><span>{formatAxis(chartMax)}</span><span>{formatAxis(chartMax * .67)}</span><span>{formatAxis(chartMax * .33)}</span><span>0</span></div>
              <div className="target-line" style={{ bottom: `${targetLinePosition}%` }}><span>自由目标 {formatMoney(fireTarget, currency, true)}</span></div>
              <div className="bars">{chart.map((bar) => {
                const barGrowth = Math.max(0, bar.value - bar.paid);
                const paidPercent = bar.value > 0 ? Math.min(100, bar.paid / bar.value * 100) : 100;
                const isMilestone = fireYear === bar.year && fireYear <= years;
                return <div className={`bar-wrap${isMilestone ? " is-milestone" : ""}`} key={bar.year} tabIndex={0} aria-label={`第 ${bar.year} 年，总额 ${formatMoney(bar.value, currency)}，本金 ${formatMoney(bar.paid, currency)}，复利 ${formatMoney(barGrowth, currency)}`}>
                  <div className="bar-tooltip"><strong>第 {bar.year} 年</strong><span>本金 {formatMoney(bar.paid, currency)} · {paidPercent.toFixed(0)}%</span><span>复利 {formatMoney(barGrowth, currency)} · {(100 - paidPercent).toFixed(0)}%</span><span>总计 {formatMoney(bar.value, currency)}</span></div>
                  <div className="bar" style={{ height: `${Math.max(4, bar.value / chartMax * 100)}%` }}><div className="bar-paid" style={{ height: `${paidPercent}%` }}></div></div><span>{bar.year}</span>
                </div>;
              })}</div>
            </div>
            <div className="chart-caption"><span>悬停或聚焦柱形查看明细</span><em>年份 →</em></div>
          </section>

          <details className="formula">
            <summary>查看本情境使用的计算公式</summary>
            <div>{investmentMode === "auto" ? <><code>FV = P₀(1+i)ⁿ + A · ((1+i)ⁿ−1) / i</code><p>标准期末定投：每期投入发生在期末；收益率为零时，直接使用本金加累计投入。</p></> : investmentMode === "manual" ? <><code>Wₜ₊₁ = Wₜ(1+r) + 0.82 × 年度可投资现金</code><p>看行情投资没有固定时点，因此用逐年递推，并以 18% 现金拖累示意等待、漏投与情绪操作。</p></> : <><code>FV = P₀(1+r)ᴺ</code><p>一次性投入只计算起投资金的复利，不包含后续现金流。</p></>}<p>书中年度简化式与这里的投入时点假设不同，不应替代不同频率下的精确模型。</p></div>
          </details>

          <details className="simulation-card" open>
            <summary><span>人生路径压力测试</span><b>1,000 路 · 可复现</b><i className="summary-chevron" aria-hidden="true"></i></summary>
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
      <footer>
        <a className="brand" href="#top"><span>W</span> 财富公式</a>
        <p>一个公式，读懂一生投资。</p>
        <div className="footer-contact"><a href="mailto:1694377957@qq.com">1694377957@qq.com</a><a href="https://github.com/JerryChen-McGill" target="_blank" rel="noreferrer">GitHub · JerryChen-McGill ↗</a></div>
        <small>© 2026 · 教育用途 · 数据仅在当前页面计算</small>
      </footer>
    </main>
  );
}
