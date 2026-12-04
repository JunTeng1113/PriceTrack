// @vitest-environment happy-dom

import { expect, test } from "vitest"
import { start } from "../src/browse.tsx"
import { budgetChartMarkup, renderPage } from "../src/page.ts"
import { emptySeries, present, update, type Snapshot } from "../src/present.ts"
import type { UsedPost } from "../src/used-post.ts"

const group = "NVIDIA RTX5060-8GB"
const asus = "華碩 DUAL-RTX5060-O8G"
const gigabyte = "技嘉 RTX5060 WINDFORCE 8G"

function snapshot(capturedAt: string, rows: readonly string[]): Snapshot {
  const options = rows.map((row) => `<option>${row}</option>`).join("")
  return {
    capturedAt,
    html: `
      <tr>
        <td>顯示卡VGA</td>
        <td>
          <select name="n12">
            <optgroup label="NVIDIA RTX5060-8G">${options}</optgroup>
            <optgroup label="NVIDIA RTX5070">
              <option>華碩 DUAL-RTX5070-O12G(2497MHz), $20990</option>
            </optgroup>
          </select>
        </td>
      </tr>
    `,
  }
}

function series() {
  return update(emptySeries(), [
    snapshot("2024-06-15T02:00:00.000Z", [`${asus}(2497MHz), $9990`, `${gigabyte}(2497MHz), $8990`]),
    snapshot("2024-06-16T02:00:00.000Z", [`${asus}(2497MHz), $10990`, `${gigabyte}(2497MHz), $9890`]),
  ])
}

function post(code: string, date: string, price: number): UsedPost {
  return { code, date, price, link: `https://example.com/${price}`, seller: `https://example.com/seller/${price}` }
}

const posts = [
  post(asus, "2024-06-15", 10000),
  post(asus, "2024-06-15", 11000),
  post(asus, "2024-06-16", 12000),
  post(asus, "2024-06-16", 13000),
  post(asus, "2024-06-16", 14000),
  post(asus, "2024-06-17", 99999),
  post(gigabyte, "2024-06-15", 8000),
  post("沒有這張卡", "2024-06-15", 1),
]

function documentOf(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html")
}

test("同一份報價只整理一次", () => {
  const prepared = series()
  const first = present(prepared, [{ type: "setGeneration", name: "50" }])
  present(prepared, [{ type: "setGeneration", name: "40" }])
  const again = present(prepared, [{ type: "setGeneration", name: "50" }])
  const line = first.modelCharts.find((chart) => chart.group === group)?.allSeries[0]?.quotes
  const repeated = again.modelCharts.find((chart) => chart.group === group)?.allSeries[0]?.quotes

  expect(line).toBeDefined()
  expect(repeated).toBe(line)
})

test("區間內同一代號合成一個盒鬚圖，畫在該晶片分組折線下方", () => {
  const doc = documentOf(renderPage(series(), [
    { type: "setGeneration", name: "50" },
    { type: "setRange", start: "2020-01-01", end: "2024-06-16" },
  ], posts))
  const section = doc.querySelector(`[aria-label="${group}"]`)
  const boxes = [...(section?.querySelectorAll('[aria-label="盒鬚圖"]') ?? [])]
  const asusBox = section?.querySelector(`[data-used] [data-code="${asus}"]`)
  const other = doc.querySelector('[aria-label="NVIDIA RTX5070"]')

  expect(section?.querySelector("[data-used]")?.getAttribute("aria-label")).toBe("二手行情")
  expect(section?.querySelector("[data-used-axis='y']")?.getAttribute("font-size")).toBe("8")
  expect(section?.querySelector("svg")?.getAttribute("data-price-chart")).toBe("")
  expect(boxes).toHaveLength(2)
  expect(asusBox?.getAttribute("data-min")).toBe("10000")
  expect(asusBox?.getAttribute("data-q1")).toBe("10500")
  expect(asusBox?.getAttribute("data-median")).toBe("12000")
  expect(asusBox?.getAttribute("data-q3")).toBe("13500")
  expect(asusBox?.getAttribute("data-max")).toBe("14000")
  expect(asusBox?.querySelector("[data-median]")).not.toBeNull()
  expect([...(section?.querySelectorAll(`[data-code="${asus}"]`) ?? [])].filter((node) => node.closest("[data-used]") !== null)).toHaveLength(1)
  expect(asusBox?.parentElement?.parentElement?.querySelectorAll("a")).toHaveLength(5)
  expect(section?.textContent).not.toContain("99999")
  expect(other?.querySelector("[data-used]")).toBeNull()
  const highest = [...(section?.querySelectorAll('svg[data-price-chart] text[data-axis="y"]') ?? [])].at(-1)?.textContent ?? ""
  expect(Number(highest.replaceAll("$", "").replaceAll(",", ""))).toBeGreaterThanOrEqual(14000)
})

test("品牌按鈕只留該品牌的盒鬚圖，而且不重畫整頁", () => {
  const session = start(series(), [{ type: "setGeneration", name: "50" }])
  session.setUsedPosts(posts)
  const marker = document.createElement("p")
  marker.id = "keep"
  document.body.append(marker)

  const button = (name: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>('[aria-label="品牌"] button')]
      .find((node) => node.textContent === name)
  const boxCodes = (): string[] =>
    [...document.querySelectorAll(`[aria-label="${group}"] [data-used] [data-code]`)]
      .map((node) => node.getAttribute("data-code") ?? "")

  expect(new Set(boxCodes())).toEqual(new Set([asus, gigabyte]))
  button("技嘉")?.click()
  expect(boxCodes()).toEqual([gigabyte])
  expect(document.getElementById("keep")).not.toBeNull()

  button("技嘉")?.click()
  expect(new Set(boxCodes())).toEqual(new Set([asus, gigabyte]))
  expect(document.getElementById("keep")).not.toBeNull()
})

test("各系列二手行情改成橫向積木，價格重疊才往上疊", () => {
  const rtx4070 = "NVIDIA RTX4070"
  const ti16 = "NVIDIA RTX4060Ti-16GB"
  const rtx4060 = "NVIDIA RTX4060"
  const card4070 = "華碩 DUAL-RTX4070-O12G"
  const card4060 = "華碩 DUAL-RTX4060TI-O16G"
  const cardPlain = "華碩 DUAL-RTX4060-O8G"
  const repeat = "https://example.com/seller/repeat"
  const series = update(emptySeries(), [{
    capturedAt: "2024-06-15T02:00:00.000Z",
    html: `
      <tr>
        <td>顯示卡VGA</td>
        <td>
          <select name="n12">
            <optgroup label="${rtx4070}">
              <option>${card4070}(2535MHz), $18990</option>
            </optgroup>
            <optgroup label="${ti16}">
              <option>${card4060}(2655MHz), $14990</option>
            </optgroup>
            <optgroup label="${rtx4060}">
              <option>${cardPlain}(2497MHz), $9990</option>
            </optgroup>
          </select>
        </td>
      </tr>
    `,
  }])
  const ask = (code: string, date: string, price: number, seller = `https://example.com/seller/${code}/${price}`): UsedPost =>
    ({ code, date, price, link: `https://example.com/${code}/${date}/${price}`, seller })
  const posts = [
    ask(card4070, "2026-06-10", 15000),
    ask(card4070, "2026-06-11", 16000, repeat),
    ask(card4070, "2026-06-12", 19000, repeat),
    ask(card4070, "2026-01-02", 8000, "https://example.com/seller/old-low"),
    ask(card4070, "2026-06-13", 17000, "https://example.com/seller/old-low"),
    ask(card4070, "2026-06-14", 18000),
    ask(card4070, "2026-06-14", 99999),
    ask(card4060, "2026-04-01", 13000),
    ask(card4060, "2026-06-01", 14000),
    ask(card4060, "2026-06-02", 15000),
    ask(card4060, "2026-06-03", 16000),
    ask(card4060, "2026-06-04", 17000),
    ask(cardPlain, "2026-06-01", 8000),
    ask(cardPlain, "2026-06-02", 9000),
    ask(cardPlain, "2026-06-03", 10000),
    ask(cardPlain, "2026-06-04", 11000),
  ]
  const actions = [
    { type: "setChipGroup" as const, name: rtx4070 },
    { type: "setChipGroup" as const, name: ti16 },
    { type: "setChipGroup" as const, name: rtx4060 },
    { type: "setRange" as const, start: "2020-01-01", end: "2026-06-15" },
  ]
  const doc = documentOf(renderPage(series, actions, posts))
  const chart = doc.querySelector("[aria-label='各核心規格二手行情'] svg[data-budget-chart]")
  const bands = [...(chart?.querySelectorAll("[data-budget-band]") ?? [])]
  const band = (label: string): Element | undefined => bands.find((node) => node.getAttribute("data-label") === label)
  const plain = band("4060")
  const lowerCard = band("4060Ti 16G")
  const upperCard = band("4070")
  const plainRect = plain?.querySelector("rect")
  const lowerRect = lowerCard?.querySelector("rect")
  const upperRect = upperCard?.querySelector("rect")

  expect(chart).not.toBeNull()
  expect(chart?.getAttribute("width")).toBe("100%")
  expect(chart?.getAttribute("style")).toContain("width:100%")
  expect(chart?.querySelector("[data-budget-axis='x']")).not.toBeNull()
  expect(bands.map((node) => node.getAttribute("data-label"))).toEqual(["4060", "4060Ti 16G", "4070"])
  expect(plain?.getAttribute("data-lower")).toBe("8500")
  expect(plain?.getAttribute("data-upper")).toBe("10500")
  expect(plain?.getAttribute("data-lane")).toBe("0")
  expect(lowerCard?.getAttribute("data-lower")).toBe("14500")
  expect(lowerCard?.getAttribute("data-upper")).toBe("16500")
  expect(lowerCard?.getAttribute("data-lane")).toBe("0")
  expect(upperCard?.getAttribute("data-lower")).toBe("15500")
  expect(upperCard?.getAttribute("data-upper")).toBe("17500")
  expect(upperCard?.getAttribute("data-lane")).toBe("1")
  expect(lowerCard?.querySelector("title")?.textContent).toBe("4060Ti 16G $14,500–$16,500")
  expect(Number(plainRect?.getAttribute("y"))).toBe(Number(lowerRect?.getAttribute("y")))
  expect(Number(upperRect?.getAttribute("y"))).toBeLessThan(Number(lowerRect?.getAttribute("y")))
  expect(Number(lowerRect?.getAttribute("width"))).toBeGreaterThan(Number(lowerRect?.getAttribute("height")))
  expect(horizontalOverlap(lowerRect, upperRect)).toBe(true)
  expect(horizontalOverlap(plainRect, lowerRect)).toBe(false)
  expect(doc.querySelector(`[aria-label="${rtx4070}"]`)).not.toBeNull()
  expect(doc.querySelector(`[aria-label="${ti16}"]`)).not.toBeNull()

  const view = present(series, actions, posts)
  const quarter = documentOf(budgetChartMarkup(view, "quarter"))
  const hybrid = documentOf(budgetChartMarkup(view, "hybrid"))
  expect(quarter.querySelector("[data-label='4060Ti 16G']")?.getAttribute("data-lower")).toBe("13500")
  expect(hybrid.querySelector("[data-label='4060Ti 16G']")?.getAttribute("data-lower")).toBe("13500")
})

function horizontalOverlap(left: Element | null | undefined, right: Element | null | undefined): boolean {
  if (left === undefined || left === null || right === undefined || right === null) {
    return false
  }
  const leftStart = Number(left.getAttribute("x"))
  const leftEnd = leftStart + Number(left.getAttribute("width"))
  const rightStart = Number(right.getAttribute("x"))
  const rightEnd = rightStart + Number(right.getAttribute("width"))
  return Math.min(leftEnd, rightEnd) - Math.max(leftStart, rightStart) > 0
}
