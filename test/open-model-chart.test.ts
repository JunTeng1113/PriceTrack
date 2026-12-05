// @vitest-environment happy-dom

import { expect, test, vi } from "vitest"
import { start } from "../src/browse.tsx"
import { emptySeries, update, type Snapshot } from "../src/present.ts"

const modelGroup = "NVIDIA RTX5060Ti-8GB"
const prime = "華碩 PRIME-RTX5060TI-8G"
const windforce = "技嘉 RTX5060Ti WINDFORCE 8G"

function vga(capturedAt: string, rows: readonly string[]): Snapshot {
  const options = rows.map((row) => `<option>${row}</option>`).join("")
  return {
    capturedAt,
    html: `
      <tr>
        <td>顯示卡VGA</td>
        <td>
          <select name="n12">
            <optgroup label="${modelGroup}">${options}</optgroup>
          </select>
        </td>
      </tr>
    `,
  }
}

test("點品牌按鈕後，圖上只留該品牌的線", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const button = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="品牌"] button')]
    .find((node) => node.textContent === "華碩")
  expect(button?.getAttribute("data-slot")).toBe("button")
  expect(button?.getAttribute("aria-pressed")).toBe("false")
  const marker = document.createElement("p")
  marker.id = "keep"
  document.body.append(marker)
  button?.click()

  const codes = (): string[] =>
    [...document.querySelectorAll(`[aria-label="${modelGroup}"] [data-code]`)]
      .map((node) => node.getAttribute("data-code") ?? "")
  expect(new Set(codes())).toEqual(new Set([prime]))
  expect(button?.getAttribute("aria-pressed")).toBe("true")
  expect(document.getElementById("keep")).not.toBeNull()

  button?.click()
  expect(new Set(codes())).toEqual(new Set([prime, windforce]))
  expect(button?.getAttribute("aria-pressed")).toBe("false")
  expect(document.getElementById("keep")).not.toBeNull()
})

test("12 個月視窗下篩品牌時，舊的金額軸和型號不會留在圖上", () => {
  const series = update(emptySeries(), [
    vga("2024-01-15T02:00:00.000Z", [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`]),
    vga("2025-06-15T02:00:00.000Z", [`${prime}(2505MHz), $19990`, `${windforce}(2497MHz), $16990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const host = document.querySelector(`[aria-label="${modelGroup}"] svg[data-price-chart]`)?.closest("[data-chart-width]")
  const labels = (): string[] =>
    [...(host?.querySelectorAll("text[data-series-label]") ?? [])].map((node) => node.textContent ?? "")
  const yLabels = (): string[] =>
    [...(host?.querySelectorAll('text[data-axis="y"]') ?? [])].map((node) => node.textContent ?? "")

  expect(labels().sort()).toEqual([prime, windforce].sort())
  expect(yLabels().length).toBeGreaterThan(0)
  expect(host?.querySelectorAll("svg[data-chart-axis]")).toHaveLength(1)

  const button = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="品牌"] button')]
    .find((node) => node.textContent === "華碩")
  button?.click()

  expect(labels()).toEqual([prime])
  expect(new Set(yLabels()).size).toBe(yLabels().length)
  expect(host?.querySelectorAll("svg[data-chart-axis]")).toHaveLength(1)
  expect(host?.querySelector("svg[data-price-chart]")?.querySelector("text[data-series-label]")).toBeNull()
})

test("12 個月視窗下篩到較短的品牌時，舊的金額軸不會留在圖旁", () => {
  const brief = "微星 RTX5060Ti VENTUS 2X 8G"
  const series = update(emptySeries(), [
    vga("2024-01-15T02:00:00.000Z", [`${prime}(2505MHz), $18990`]),
    vga("2025-06-15T02:00:00.000Z", [`${prime}(2505MHz), $19990`, `${brief}(2490MHz), $16990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const host = document.querySelector(`[aria-label="${modelGroup}"] svg[data-price-chart]`)?.closest("[data-chart-width]")
  expect(host?.querySelector("svg[data-chart-axis]")).not.toBeNull()

  const button = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="品牌"] button')]
    .find((node) => node.textContent === "微星")
  button?.click()

  const labels = [...(host?.querySelectorAll("text[data-series-label]") ?? [])].map((node) => node.textContent)
  expect(labels).toEqual([brief])
  expect(host?.querySelector("svg[data-chart-axis]")).toBeNull()
  expect(host?.querySelector("[data-chart-row]")).toBeNull()
  expect(host?.querySelector("svg[data-price-chart]")?.querySelector("text[data-series-label]")?.textContent).toBe(brief)
})

test("僅顯示在售只留最新快照裡沒有售罄的代號", () => {
  const gone = "微星 RTX5060Ti VENTUS 2X 8G"
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [
      `${prime}(2505MHz), $18990`,
      `${windforce}(2497MHz), $17990`,
      `${gone}(2490MHz), $16990`,
    ]),
    vga("2024-06-16T02:00:00.000Z", [
      `${prime}(2505MHz), $19990`,
      `${windforce}(2497MHz), $18990 售罄`,
    ]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const button = document.querySelector<HTMLButtonElement>('button[aria-label="僅顯示在售"]')
  const codes = (): string[] =>
    [...document.querySelectorAll(`[aria-label="${modelGroup}"] [data-code]`)]
      .map((node) => node.getAttribute("data-code") ?? "")
  expect(button?.getAttribute("aria-pressed")).toBe("false")
  expect(new Set(codes())).toEqual(new Set([prime, windforce, gone]))

  const marker = document.createElement("p")
  marker.id = "keep"
  document.body.append(marker)
  button?.click()

  expect(button?.getAttribute("aria-pressed")).toBe("true")
  expect(new Set(codes())).toEqual(new Set([prime]))
  expect(document.getElementById("keep")).not.toBeNull()

  button?.click()
  expect(button?.getAttribute("aria-pressed")).toBe("false")
  expect(new Set(codes())).toEqual(new Set([prime, windforce, gone]))
})

test("按下品牌或僅顯示在售時，每一張圖一起篩", () => {
  const otherGroup = "NVIDIA RTX5070-12GB"
  const asus5070 = "華碩 PRIME-RTX5070-12G"
  const msi5070 = "微星 RTX5070 12G VENTUS"
  const page = (capturedAt: string, rows: readonly { group: string; options: readonly string[] }[]): Snapshot => {
    const groups = rows.map((row) => {
      const options = row.options.map((option) => `<option>${option}</option>`).join("")
      return `<optgroup label="${row.group}">${options}</optgroup>`
    }).join("")
    return {
      capturedAt,
      html: `<tr><td>顯示卡VGA</td><td><select name="n12">${groups}</select></td></tr>`,
    }
  }
  const series = update(emptySeries(), [
    page("2024-06-15T02:00:00.000Z", [
      { group: modelGroup, options: [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`] },
      { group: otherGroup, options: [`${asus5070}(2500MHz), $28990`, `${msi5070}(2490MHz), $27990`] },
    ]),
    page("2024-06-16T02:00:00.000Z", [
      { group: modelGroup, options: [`${prime}(2505MHz), $19990`, `${windforce}(2497MHz), $18990 售罄`] },
      { group: otherGroup, options: [`${asus5070}(2500MHz), $29990`] },
    ]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const brand = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="品牌"] button')]
      .find((node) => node.textContent === name)
  const codes = (group: string): string[] =>
    [...document.querySelectorAll(`[aria-label="${group}"] [data-code]`)]
      .map((node) => node.getAttribute("data-code") ?? "")
  const bar = document.querySelector('[aria-label="側邊欄"]')

  expect(document.querySelectorAll('button[aria-label="僅顯示在售"]')).toHaveLength(1)
  expect(document.querySelectorAll('[aria-label="品牌"]')).toHaveLength(1)
  expect(bar?.classList.contains("sticky")).toBe(true)
  expect(bar?.classList.contains("top-0")).toBe(true)
  expect(bar?.classList.contains("h-dvh")).toBe(true)
  expect(document.querySelector(`[aria-label="${modelGroup}"] [aria-label="品牌"]`)).toBeNull()

  brand("華碩")?.click()
  expect(brand("華碩")?.getAttribute("aria-pressed")).toBe("true")
  expect(new Set(codes(modelGroup))).toEqual(new Set([prime]))
  expect(new Set(codes(otherGroup))).toEqual(new Set([asus5070]))

  const sale = document.querySelector<HTMLButtonElement>('button[aria-label="僅顯示在售"]')
  sale?.click()
  expect(sale?.getAttribute("aria-pressed")).toBe("true")
  expect(new Set(codes(modelGroup))).toEqual(new Set([prime]))
  expect(new Set(codes(otherGroup))).toEqual(new Set([asus5070]))

  brand("華碩")?.click()
  expect(brand("華碩")?.getAttribute("aria-pressed")).toBe("false")
  expect(new Set(codes(modelGroup))).toEqual(new Set([prime]))
  expect(new Set(codes(otherGroup))).toEqual(new Set([asus5070]))

  sale?.click()
  expect(sale?.getAttribute("aria-pressed")).toBe("false")
  expect(new Set(codes(modelGroup))).toEqual(new Set([prime, windforce]))
  expect(new Set(codes(otherGroup))).toEqual(new Set([asus5070, msi5070]))
})

test("品牌可以複選，再點一次就取消", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const button = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="品牌"] button')]
      .find((node) => node.textContent === name)
  const codes = (): string[] =>
    [...document.querySelectorAll(`[aria-label="${modelGroup}"] [data-code]`)]
      .map((node) => node.getAttribute("data-code") ?? "")

  button("華碩")?.click()
  button("技嘉")?.click()
  expect(button("華碩")?.getAttribute("aria-pressed")).toBe("true")
  expect(button("技嘉")?.getAttribute("aria-pressed")).toBe("true")
  expect(new Set(codes())).toEqual(new Set([prime, windforce]))

  button("華碩")?.click()
  expect(button("華碩")?.getAttribute("aria-pressed")).toBe("false")
  expect(button("技嘉")?.getAttribute("aria-pressed")).toBe("true")
  expect(new Set(codes())).toEqual(new Set([windforce]))
})

test("滑鼠移到線上時，頁面不重畫", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $10000`]),
    vga("2024-06-16T02:00:00.000Z", [`${prime}(2505MHz), $11000`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const line = document.querySelector<SVGLineElement>(`[aria-label="${modelGroup}"] line[data-code="${prime}"]`)
  expect(line).not.toBeNull()
  const marker = document.createElement("p")
  marker.id = "keep"
  document.body.append(marker)
  line?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))

  expect(document.querySelector('[aria-label="讀數"]')).toBeNull()
  expect(document.getElementById("keep")).not.toBeNull()
})

test("滑鼠沒停在折線上時，不 focus 任何一條線", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`]),
    vga("2024-06-18T02:00:00.000Z", [`${prime}(2505MHz), $19990`, `${windforce}(2497MHz), $16990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const svg = document.querySelector(`[aria-label="${modelGroup}"] svg`)
  const name = (): Element | undefined =>
    [...document.querySelectorAll(`[aria-label="${modelGroup}"] text[data-series-label]`)]
      .find((node) => node.textContent === prime)
  const opacity = (code: string): string | null =>
    document.querySelector(`[aria-label="${modelGroup}"] circle[data-code="${code}"]`)?.getAttribute("opacity") ?? null
  const line = svg?.querySelector(`line[data-hit="true"][data-code="${prime}"]`)
  const gap = svg?.querySelector(`[data-day="2024-06-16"][data-code="${prime}"]`)

  line?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
  expect(opacity(windforce)).toBe("0.25")

  line?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: name() ?? null }))
  expect(opacity(windforce)).toBe("0.25")
  expect(name()?.getAttribute("data-focused")).toBe("true")

  name()?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }))
  expect(opacity(prime)).toBe("1")
  expect(opacity(windforce)).toBe("1")
  expect(name()?.getAttribute("data-focused")).toBe("false")

  name()?.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  gap?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
  expect(opacity(prime)).toBe("1")
  expect(opacity(windforce)).toBe("1")
})

test("滑鼠停在型號名稱上時 focus 該折線", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`]),
    vga("2024-06-18T02:00:00.000Z", [`${prime}(2505MHz), $19990`, `${windforce}(2497MHz), $16990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const marker = document.createElement("p")
  marker.id = "keep"
  document.body.append(marker)
  const name = (code: string): Element | undefined =>
    [...document.querySelectorAll(`[aria-label="${modelGroup}"] text[data-series-label]`)]
      .find((node) => node.textContent === code)
  const opacity = (code: string): string | null =>
    document.querySelector(`[aria-label="${modelGroup}"] circle[data-code="${code}"]`)?.getAttribute("opacity") ?? null

  name(prime)?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
  expect(name(prime)?.getAttribute("data-focused")).toBe("true")
  expect(name(windforce)?.getAttribute("data-focused")).toBe("false")
  expect(opacity(prime)).toBe("1")
  expect(opacity(windforce)).toBe("0.25")

  name(windforce)?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
  expect(name(windforce)?.getAttribute("data-focused")).toBe("true")
  expect(opacity(prime)).toBe("0.25")
  expect(opacity(windforce)).toBe("1")

  name(windforce)?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }))
  expect(name(windforce)?.getAttribute("data-focused")).toBe("false")
  expect(opacity(prime)).toBe("1")
  expect(opacity(windforce)).toBe("1")
  expect(document.getElementById("keep")).not.toBeNull()
})

test("滑鼠移到一條線上時其他線變半透明，移開就恢復", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $10000`, `${windforce}(2497MHz), $20000`]),
    vga("2024-06-18T02:00:00.000Z", [`${prime}(2505MHz), $13000`, `${windforce}(2497MHz), $22000`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const svg = document.querySelector(`[aria-label="${modelGroup}"] svg`)
  expect(svg).not.toBeNull()
  if (svg === null) {
    return
  }
  const opacity = (code: string): string | null =>
    svg.querySelector(`line[data-code="${code}"]`)?.getAttribute("opacity") ?? null
  const stack = (): string[] =>
    [...svg.querySelectorAll("line[data-code], circle[data-code]")]
      .filter((node) => node.getAttribute("data-hit") !== "true")
      .map((node) => node.getAttribute("data-code") ?? "")
  const primeLine = svg.querySelector(`line[data-code="${prime}"]`)
  const otherLine = svg.querySelector(`line[data-code="${windforce}"]`)
  primeLine?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
  expect(opacity(prime)).toBe("1")
  expect(opacity(windforce)).toBe("0.25")
  expect(stack().lastIndexOf(windforce)).toBeLessThan(stack().indexOf(prime))

  otherLine?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))
  expect(opacity(windforce)).toBe("1")
  expect(opacity(prime)).toBe("0.25")
  expect(stack().lastIndexOf(prime)).toBeLessThan(stack().indexOf(windforce))

  primeLine?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }))
  expect(opacity(prime)).toBe("1")
  expect(opacity(windforce)).toBe("1")
  expect(stack().lastIndexOf(prime)).toBeLessThan(stack().indexOf(windforce))
})

test("每一條折線懸停都會出現 Tooltip", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $10000`, `${windforce}(2497MHz), $20000`]),
    vga("2024-06-16T02:00:00.000Z", [`${prime}(2505MHz), $11000`]),
    vga("2024-06-18T02:00:00.000Z", [`${prime}(2505MHz), $13000`, `${windforce}(2497MHz), $22000`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const svg = document.querySelector(`[aria-label="${modelGroup}"] svg`)
  expect(svg?.querySelectorAll("[data-day]").length).toBe(0)

  for (const code of [prime, windforce]) {
    const line = svg?.querySelector(`line[data-hit="true"][data-code="${code}"]`)
    expect(line).not.toBeNull()
    line?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: 40, clientY: 40 }))
    const rows = [...document.querySelectorAll('[role="tooltip"] p')].map((node) => node.textContent ?? "")
    expect(document.querySelector('[role="tooltip"]')?.classList.contains("hidden")).toBe(false)
    expect(rows[1]).toBe(code)
  }
})

test("滑鼠停在折線上時，Tooltip 顯示日期、型號名稱與價格", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $10000`, `${windforce}(2497MHz), $20000`]),
    vga("2024-06-18T02:00:00.000Z", [`${prime}(2505MHz), $13000`, `${windforce}(2497MHz), $22000`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const svg = document.querySelector(`[aria-label="${modelGroup}"] svg`)
  const line = svg?.querySelector(`line[data-hit="true"][data-code="${prime}"]`)
  const rows = (): string[] =>
    [...document.querySelectorAll('[role="tooltip"] p')].map((node) => node.textContent ?? "")

  line?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: 30, clientY: 40 }))
  expect(document.querySelector('[role="tooltip"]')?.classList.contains("hidden")).toBe(false)
  expect(rows()).toEqual([line?.getAttribute("data-to-date"), prime, "$13,000"])

  const point = svg?.querySelector(`circle[data-date="2024-06-15"][data-code="${prime}"]`)
  point?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: 20, clientY: 20 }))
  expect(rows()).toEqual(["2024-06-15", prime, "$10,000"])

  point?.dispatchEvent(new MouseEvent("mouseout", { bubbles: true }))
  expect(document.querySelector('[role="tooltip"]')?.classList.contains("hidden")).toBe(true)
})

test("下架的日子在 Tooltip 標明下架", () => {
  const series = update(emptySeries(), [
    vga("2024-06-15T02:00:00.000Z", [`${prime}(2505MHz), $10000`, `${windforce}(2497MHz), $20000`]),
    vga("2024-06-16T02:00:00.000Z", [`${prime}(2505MHz), $11000`]),
    vga("2024-06-17T02:00:00.000Z", [`${prime}(2505MHz), $12000`, `${windforce}(2497MHz), $22000`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const svg = document.querySelector(`[aria-label="${modelGroup}"] svg`)
  const removed = svg?.querySelector(`circle[data-code="${windforce}"][data-delisted="true"]`)
  removed?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: 40, clientY: 40 }))
  const removedRows = [...document.querySelectorAll('[role="tooltip"] p')].map((node) => node.textContent ?? "")
  expect(removedRows).toEqual(["2024-06-16", windforce, "$20,000", "下架"])

  const kept = svg?.querySelector(`circle[data-code="${prime}"][data-date="2024-06-16"]`)
  kept?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: 80, clientY: 40 }))
  const keptRows = [...document.querySelectorAll('[role="tooltip"] p')].map((node) => node.textContent ?? "")
  expect(keptRows).toEqual(["2024-06-16", prime, "$11,000"])
})

test("晶片分組可以複選，搜尋後留下勾選的圖", () => {
  const fifty = "NVIDIA RTX5090"
  const older = "NVIDIA RTX4070"
  const other = "NVIDIA RTX3060-8GB"
  const html = `
    <tr>
      <td>顯示卡VGA</td>
      <td>
        <select name="n12">
          <optgroup label="${fifty}"><option>華碩 TUF-RTX5090(2520MHz), $99990</option></optgroup>
          <optgroup label="${older}"><option>華碩 DUAL-RTX4070-O12G(2535MHz), $18990</option></optgroup>
          <optgroup label="NVIDIA RTX3060"><option>華碩 DUAL-RTX3060-O8G(1807MHz), $9990</option></optgroup>
          <optgroup label="AMD RX6800"><option>華碩 Radeon RX6800-16G(1800MHz), $19990</option></optgroup>
        </select>
      </td>
    </tr>
  `
  start(update(emptySeries(), [{ capturedAt: "2024-06-15T02:00:00.000Z", html }]))

  const item = (name: string): HTMLElement | undefined =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((node) => node.textContent === name)
  const vendor = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="晶片廠"] button')]
      .find((node) => node.textContent === name)

  expect(document.querySelector('[aria-label="晶片廠"]')?.closest("label")).toBeNull()
  expect(vendor("NVIDIA")?.getAttribute("aria-pressed")).toBe("true")
  expect(item(older)?.classList.contains("hidden")).toBe(false)
  expect(item("AMD RX6800")?.classList.contains("hidden")).toBe(true)
  vendor("NVIDIA")?.click()
  expect(vendor("NVIDIA")?.getAttribute("aria-pressed")).toBe("true")
  expect(vendor("NVIDIA")?.className).toContain("aria-pressed:bg-slate-900")

  document.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.click()
  item(older)?.click()
  item(other)?.click()
  expect(vendor("NVIDIA")?.getAttribute("aria-pressed")).toBe("true")
  expect(item(older)?.getAttribute("aria-selected")).toBe("true")
  expect(item(other)?.getAttribute("aria-selected")).toBe("true")

  expect(document.querySelector('[data-slot="select-content"]')?.classList.contains("hidden")).toBe(false)
  expect(document.querySelector('[aria-label="核心規格"]')?.textContent).toBe(`${older}、${other}`)
  document.querySelector<HTMLButtonElement>('button[aria-label="搜尋"]')?.click()

  expect(document.querySelector(`[aria-label="${older}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${other}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${fifty}"]`)).toBeNull()

  document.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.click()
  item(other)?.click()
  document.querySelector<HTMLButtonElement>('button[aria-label="搜尋"]')?.click()

  expect(document.querySelector(`[aria-label="${older}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${other}"]`)).toBeNull()
})

test("選 AMD 核心規格後搜尋會畫出該組", () => {
  const html = `
    <tr>
      <td>顯示卡VGA</td>
      <td>
        <select name="n12">
          <optgroup label="NVIDIA RTX4070"><option>華碩 DUAL-RTX4070-O12G(2535MHz), $18990</option></optgroup>
          <optgroup label="AMD RX6800"><option>華碩 Radeon RX6800-16G(1800MHz), $19990</option></optgroup>
        </select>
      </td>
    </tr>
  `
  start(update(emptySeries(), [{ capturedAt: "2024-06-15T02:00:00.000Z", html }]))

  const item = (name: string): HTMLElement | undefined =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((node) => node.textContent === name)
  const vendor = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="晶片廠"] button')]
      .find((node) => node.textContent === name)

  vendor("AMD")?.click()
  expect(vendor("AMD")?.getAttribute("aria-pressed")).toBe("true")
  expect(item("AMD RX6800")?.classList.contains("hidden")).toBe(false)
  expect(item("NVIDIA RTX4070")?.classList.contains("hidden")).toBe(true)
  document.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.click()
  item("AMD RX6800")?.click()
  document.querySelector<HTMLButtonElement>('button[aria-label="搜尋"]')?.click()

  expect(document.querySelector('[aria-label="AMD RX6800"]')).not.toBeNull()
  expect(document.querySelector('[aria-label="NVIDIA RTX4070"]')).toBeNull()
})

test("搜尋容量寫成 16G 的 AMD 分組時，仍畫出整理後的規格", async () => {
  const original = globalThis.fetch
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith("/api/models")) {
      return new Response(JSON.stringify({
        models: [],
        groups: ["AMD Radeon RX7800XT-16G"],
      }))
    }
    if (url.includes("/api/series")) {
      return new Response(JSON.stringify({
        quotes: [{
          code: "華碩 Radeon RX7800XT-16G",
          date: "2024-06-15",
          sellingPrice: 19990,
          group: "AMD Radeon RX7800XT-16G",
          rowText: "華碩 Radeon RX7800XT-16G(1800MHz), $19990",
          capturedAt: "2024-06-15T02:00:00.000Z",
          rowIndex: 0,
          source: "估價頁",
        }],
      }))
    }
    if (url.includes("/api/used")) {
      return new Response(JSON.stringify({ posts: [] }))
    }
    return new Response("{}", { status: 404 })
  }) as typeof fetch

  start(emptySeries())
  await vi.waitFor(() => {
    const names = [...document.querySelectorAll('[data-slot="select-item"]')].map((node) => node.textContent)
    expect(names).toContain("AMD Radeon RX7800XT-16G")
  })
  const vendor = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="晶片廠"] button')]
    .find((node) => node.textContent === "AMD")
  vendor?.click()
  const item = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
    .find((node) => node.textContent === "AMD Radeon RX7800XT-16G")
  item?.click()
  document.querySelector<HTMLButtonElement>('button[aria-label="搜尋"]')?.click()
  await vi.waitFor(() => {
    expect(document.querySelector('[aria-label="AMD Radeon RX7800XT-16GB"]')).not.toBeNull()
  })
  globalThis.fetch = original
})

test("尚未載入報價時，搜尋 AMD 分組會向 API 要資料", async () => {
  const original = globalThis.fetch
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith("/api/models")) {
      return new Response(JSON.stringify({
        models: [{ label: "4070", groups: ["NVIDIA RTX4070"] }],
        groups: ["NVIDIA RTX4070", "AMD RX6800"],
      }))
    }
    if (url.includes("/api/series")) {
      return new Response(JSON.stringify({
        quotes: [{
          code: "華碩 Radeon RX6800-16G",
          date: "2024-06-15",
          sellingPrice: 19990,
          group: "AMD RX6800",
          rowText: "華碩 Radeon RX6800-16G(1800MHz), $19990",
          capturedAt: "2024-06-15T02:00:00.000Z",
          rowIndex: 0,
          source: "估價頁",
        }],
      }))
    }
    if (url.includes("/api/used")) {
      return new Response(JSON.stringify({ posts: [] }))
    }
    return new Response("{}", { status: 404 })
  }) as typeof fetch

  start(emptySeries())
  await vi.waitFor(() => {
    const names = [...document.querySelectorAll('[data-slot="select-item"]')].map((node) => node.textContent)
    expect(names).toContain("AMD RX6800")
  })

  const vendor = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="晶片廠"] button')]
    .find((node) => node.textContent === "AMD")
  vendor?.click()
  const item = [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
    .find((node) => node.textContent === "AMD RX6800")
  expect(item?.classList.contains("hidden")).toBe(false)
  document.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.click()
  item?.click()
  document.querySelector<HTMLButtonElement>('button[aria-label="搜尋"]')?.click()

  await vi.waitFor(() => {
    expect(document.querySelector('[aria-label="AMD RX6800"]')).not.toBeNull()
  })
  const seriesCall = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls
    .map((call) => String(call[0]))
    .find((url) => url.includes("/api/series"))
  expect(seriesCall).toContain(encodeURIComponent("AMD RX6800"))
  globalThis.fetch = original
})

test("點型號 checkbox 就改畫該型號，並清掉已選的晶片分組", () => {
  const fifty = "NVIDIA RTX5090"
  const older = "NVIDIA RTX4070"
  const other = "NVIDIA RTX3060-8GB"
  const html = `
    <tr>
      <td>顯示卡VGA</td>
      <td>
        <select name="n12">
          <optgroup label="${fifty}"><option>華碩 TUF-RTX5090(2520MHz), $99990</option></optgroup>
          <optgroup label="${older}"><option>華碩 DUAL-RTX4070-O12G(2535MHz), $18990</option></optgroup>
          <optgroup label="NVIDIA RTX3060"><option>華碩 DUAL-RTX3060-O8G(1807MHz), $9990</option></optgroup>
        </select>
      </td>
    </tr>
  `
  start(update(emptySeries(), [{ capturedAt: "2024-06-15T02:00:00.000Z", html }]))

  const model = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="型號"] button')]
      .find((node) => node.textContent === name)
  const item = (name: string): HTMLElement | undefined =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="select-item"]')]
      .find((node) => node.textContent === name)

  expect([...document.querySelectorAll('[aria-label="型號"] button')].map((button) => button.textContent)).toEqual([
    "5090",
    "4070",
    "3060",
  ])
  expect(model("5090")?.getAttribute("aria-pressed")).toBe("false")
  expect(document.querySelector(`[aria-label="${fifty}"]`)).toBeNull()
  expect(document.querySelector(`[aria-label="${older}"]`)).toBeNull()

  model("4070")?.click()
  expect(model("4070")?.getAttribute("aria-pressed")).toBe("true")
  expect(model("5090")?.getAttribute("aria-pressed")).toBe("false")
  expect(document.querySelector(`[aria-label="${older}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${fifty}"]`)).toBeNull()
  expect(document.querySelector(`[aria-label="${other}"]`)).toBeNull()

  document.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.click()
  item(fifty)?.click()
  document.querySelector<HTMLButtonElement>('button[aria-label="搜尋"]')?.click()
  expect(document.querySelector(`[aria-label="${fifty}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${older}"]`)).toBeNull()
  expect(model("4070")?.getAttribute("aria-pressed")).toBe("false")
  expect(model("5090")?.getAttribute("aria-pressed")).toBe("true")

  model("3060")?.click()
  expect(model("3060")?.getAttribute("aria-pressed")).toBe("true")
  expect(model("5090")?.getAttribute("aria-pressed")).toBe("true")
  expect(document.querySelector(`[aria-label="${other}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${fifty}"]`)).not.toBeNull()
  expect(document.querySelector('[aria-label="核心規格"]')?.textContent).toBe("")
})

test("型號可以複選，取消後不畫任何圖", () => {
  const fifty = "NVIDIA RTX5090"
  const older = "NVIDIA RTX4070"
  const other = "NVIDIA RTX3060-8GB"
  const html = `
    <tr>
      <td>顯示卡VGA</td>
      <td>
        <select name="n12">
          <optgroup label="${fifty}"><option>華碩 TUF-RTX5090(2520MHz), $99990</option></optgroup>
          <optgroup label="${older}"><option>華碩 DUAL-RTX4070-O12G(2535MHz), $18990</option></optgroup>
          <optgroup label="NVIDIA RTX3060"><option>華碩 DUAL-RTX3060-O8G(1807MHz), $9990</option></optgroup>
        </select>
      </td>
    </tr>
  `
  start(update(emptySeries(), [{ capturedAt: "2024-06-15T02:00:00.000Z", html }]))

  const model = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="型號"] button')]
      .find((node) => node.textContent === name)

  model("4070")?.click()
  model("3060")?.click()
  expect(model("4070")?.getAttribute("aria-pressed")).toBe("true")
  expect(model("3060")?.getAttribute("aria-pressed")).toBe("true")
  expect(document.querySelector(`[aria-label="${older}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${other}"]`)).not.toBeNull()
  expect(document.querySelector(`[aria-label="${fifty}"]`)).toBeNull()

  model("4070")?.click()
  model("3060")?.click()
  expect(model("4070")?.getAttribute("aria-pressed")).toBe("false")
  expect(model("3060")?.getAttribute("aria-pressed")).toBe("false")
  expect(document.querySelector(`[aria-label="${fifty}"]`)).toBeNull()
  expect(document.querySelector(`[aria-label="${older}"]`)).toBeNull()
  expect(document.querySelector(`[aria-label="${other}"]`)).toBeNull()
})

test("跨很多天的圖不為每個缺日各做一個節點", () => {
  const series = update(emptySeries(), [
    vga("2024-01-01T02:00:00.000Z", [`${prime}(2505MHz), $18990`, `${windforce}(2497MHz), $17990`]),
    vga("2024-07-01T02:00:00.000Z", [`${prime}(2505MHz), $19990`, `${windforce}(2497MHz), $16990`]),
  ])
  start(series, [{ type: "setGeneration", name: "50" }])

  const svg = document.querySelector(`[aria-label="${modelGroup}"] svg`)
  expect(svg?.querySelectorAll("[data-day]").length).toBe(0)
  expect(svg?.querySelectorAll("circle[data-date]").length).toBe(4)
})

test("側邊欄的日期範圍同時套到每一張圖，而且側邊欄可以收合", () => {
  const otherGroup = "NVIDIA RTX5070-12GB"
  const other = "華碩 DUAL-RTX5070-O12G"
  const rows = (price: number, soldOut = false): string =>
    `<option>${prime}(2505MHz), $${price}</option><option>${windforce}(2497MHz), $${price - 1000}${soldOut ? " 售罄" : ""}</option>`
  const page = (capturedAt: string): Snapshot => ({
    capturedAt,
    html: `
      <tr><td>顯示卡VGA</td><td><select name="n12">
        <optgroup label="${modelGroup}">${rows(18990)}</optgroup>
        <optgroup label="${otherGroup}"><option>${other}(2500MHz), $28990</option></optgroup>
      </select></td></tr>
    `,
  })
  start(update(emptySeries(), [page("2023-01-15T02:00:00.000Z"), page("2025-06-15T02:00:00.000Z")]), [
    { type: "setGeneration", name: "50" },
  ])

  const widthOf = (group: string): number =>
    Number(document.querySelector(`[aria-label="${group}"] svg[data-price-chart]`)?.getAttribute("viewBox")?.split(" ")[2])
  const yearWidth = widthOf(modelGroup)
  const otherYear = widthOf(otherGroup)

  expect(document.querySelector<HTMLButtonElement>('button[aria-label="12 個月"]')?.getAttribute("aria-pressed")).toBe("true")
  expect(yearWidth).toBeGreaterThan(400)
  expect(otherYear).toBeGreaterThan(400)

  document.querySelector<HTMLButtonElement>('button[aria-label="3 個月"]')?.click()
  expect(widthOf(modelGroup)).toBeGreaterThan(yearWidth)
  expect(widthOf(otherGroup)).toBeGreaterThan(otherYear)
  expect(document.querySelector<HTMLButtonElement>('button[aria-label="3 個月"]')?.getAttribute("aria-pressed")).toBe("true")

  document.querySelector<HTMLButtonElement>('button[aria-label="整張"]')?.click()
  expect(widthOf(modelGroup)).toBe(400)
  expect(widthOf(otherGroup)).toBe(400)

  document.querySelector<HTMLButtonElement>('button[aria-label="收合側邊欄"]')?.click()
  expect(document.querySelector("[data-sidebar-panel]")?.classList.contains("hidden")).toBe(true)
  expect(document.querySelector('button[aria-label="展開側邊欄"]')?.textContent).toBe("展開")

  const older = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="型號"] button')]
    .find((button) => button.textContent === "5070")
  older?.click()
  expect(document.querySelector("[data-sidebar-panel]")?.classList.contains("hidden")).toBe(true)

  document.querySelector<HTMLButtonElement>('button[aria-label="展開側邊欄"]')?.click()
  expect(document.querySelector("[data-sidebar-panel]")?.classList.contains("hidden")).toBe(false)
  expect(document.querySelector<HTMLButtonElement>('button[aria-label="3 個月"]')?.getAttribute("aria-pressed")).toBe("false")
  expect(document.querySelector<HTMLButtonElement>('button[aria-label="整張"]')?.getAttribute("aria-pressed")).toBe("true")
})
