import type { Agent, AgentProfile, Chatroom, Run, RunPhase } from '@/types'
import { NOW } from './people'

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Chatrooms per version, oldest → newest. Chosen so the agent page shows mixed versions. */
const distribution: Record<string, number[]> = {
  p01: [2, 4, 9, 37],
  p02: [6, 14],
  p03: [3, 13, 0], // 1.2 was rolled back to 1.1 two days after release
  p04: [11, 7],
  p05: [1, 2, 3, 6],
  p06: [8, 19],
  p07: [5, 9, 22],
  p08: [16],
  p09: [3, 10, 4],
  p10: [4, 6, 12],
}

const titles: Record<string, string[]> = {
  report: ['本週 A 線不良率', 'W48 品質週報', '月底結算報表', '客訴件數彙整', '良率趨勢比較', '夜班產出差異', '8D 進度追蹤', '供應商來料異常', 'DPPM 異常說明', '設備稼動率'],
  research: ['電容規格比較', '焊點裂紋原因', 'ESD 失效文獻', '替代料評估', '熱循環測試資料', '材料 datasheet 查詢', '過去類似異常', '量測方法比較'],
  action: ['開立重工工單', '更新換線排程', '批次關閉工單', '補登檢驗結果', '料號建立申請', '變更工單數量', '通知品保覆判'],
}

const owners = ['林佳蓉', '黃志明', '吳雅婷', '李承恩', '郭品妤', '曾柏宇', '楊心怡', '謝明哲', '洪佩君', '邱冠廷', '蘇怡安', '彭俊宏']

export const FULL_CHATROOM_ID = 'cr-p01-full'

export function buildChatrooms(profiles: AgentProfile[], agents: Agent[], goldenTypeOf: (p: AgentProfile) => string): Chatroom[] {
  const out: Chatroom[] = []
  profiles.forEach((p, pi) => {
    const agent = agents.find((a) => a.profileId === p.id && a.kind === 'prod')
    if (!agent) return
    const r = rng(1000 + pi * 97)
    const dist = distribution[p.id] ?? []
    const pool = titles[goldenTypeOf(p)] ?? titles.report
    p.versions.forEach((v, vi) => {
      const n = dist[vi] ?? 0
      const start = new Date(v.publishedAt).getTime()
      // the version the agent runs (newest, or the one it was rolled back to) keeps taking chatrooms until now
      const live = agent.version ? v.version === agent.version : vi + 1 === p.versions.length
      const end = !live && vi + 1 < p.versions.length ? new Date(p.versions[vi + 1].publishedAt).getTime() : NOW.getTime() - 3600e3
      for (let i = 0; i < n; i++) {
        const created = start + r() * Math.max(end - start, 3600e3)
        const lastActive = Math.min(NOW.getTime() - r() * 3 * 864e5, created + r() * 40 * 864e5)
        const runs = 1 + Math.floor(r() * 24)
        out.push({
          id: `cr-${p.id}-${v.version}-${i + 1}`,
          agentId: agent.id,
          profileId: p.id,
          title: pool[Math.floor(r() * pool.length)],
          ownerName: owners[Math.floor(r() * owners.length)],
          version: v.version,
          createdAt: new Date(created).toISOString(),
          lastActiveAt: new Date(Math.max(lastActive, created)).toISOString(),
          runCount: runs,
          tokens: runs * (2500 + Math.floor(r() * 9000)),
        })
      }
    })
  })
  // The full conversation: p01, locked on 2.3
  out.push({
    id: FULL_CHATROOM_ID,
    agentId: 'a-p01',
    profileId: 'p01',
    title: 'W49 品保週報草稿',
    ownerName: '林佳蓉',
    version: '2.3',
    createdAt: '2026-12-03T08:52:00+08:00',
    lastActiveAt: '2026-12-03T09:41:00+08:00',
    runCount: 8,
    tokens: fullRuns.reduce((s, x) => s + x.inputTokens + x.outputTokens, 0),
  })
  return out
}

const turns: [string, string][] = [
  ['幫我整理 W49 的品保週報，先列出三條產線的不良率。', '已擷取 W49（12/1–12/3）MES 資料，擷取時間 12/3 08:50。\n\n| 產線 | 投入 | 不良 | 不良率 |\n|---|---:|---:|---:|\n| A 線 | 18,420 | 96 | 0.52% |\n| B 線 | 15,310 | 141 | 0.92% |\n| C 線 | 9,870 | 38 | 0.38% |\n\nB 線高於上週（0.61%）。要先展開 B 線的不良項目嗎？'],
  ['好，展開 B 線前五大不良。', 'B 線 W49 前五大不良（依件數）：\n1. 錫橋 52 件（36.9%）\n2. 零件偏移 31 件（22.0%）\n3. 空焊 24 件（17.0%）\n4. 刮傷 18 件（12.8%）\n5. 異物 9 件（6.4%）\n\n錫橋從上週 21 件增加到 52 件，是主要增幅來源。'],
  ['錫橋增加的原因有資料嗎？', '目前資料只能確認時間點：錫橋集中在 12/2 夜班（38 件），同時段有一次鋼板更換紀錄（工單 RW-26-1182）。\n\n資料不足以判定原因，我不做推測。建議把這筆列入 8D 追蹤，由製程工程確認鋼板開孔。'],
  ['好，幫我加一筆 8D，負責人寫製程工程課。', '已在週報草稿的 8D 追蹤加入：\n- 編號：8D-26-0349（暫編，正式編號待品保系統建立）\n- 問題：B 線錫橋異常增加\n- 負責：製程工程課\n- 到期日：12/10\n- 狀態：待分析\n\n提醒：這只寫進週報草稿，沒有在品保系統開單。'],
  ['列出還沒結案的 8D。', '未結案 8D 共 4 筆：\n| 編號 | 問題 | 負責 | 到期 | 狀態 |\n|---|---|---|---|---|\n| 8D-26-0311 | 來料尺寸偏差 | 供應商品質課 | 11/28 | 逾期 6 天 |\n| 8D-26-0327 | C 線外觀刮傷 | 製造二課 | 12/05 | 對策驗證中 |\n| 8D-26-0340 | 客訴：連接器鬆脫 | 品保一課 | 12/12 | 原因分析中 |\n| 8D-26-0349 | B 線錫橋增加 | 製程工程課 | 12/10 | 待分析（本週新增） |'],
  ['0311 逾期了，幫我在週報標註。', '已在 8D-26-0311 加上「逾期 6 天」標註，並移到 8D 表格第一列。週報摘要也補了一句：「供應商來料尺寸偏差 8D 已逾期，需供應商品質課回覆時程。」'],
  ['好，產生完整週報給我看。', '# W49 品保週報（草稿）\n\n## 本週結論\n- A 線：不良率 0.52%，持平。\n- B 線：不良率 0.92%，主要來自錫橋增加，已開 8D 追蹤。\n- C 線：不良率 0.38%，為本季最低。\n\n## 不良率與 DPPM\n（表格同前，DPPM：A 5,212／B 9,210／C 3,850）\n\n## 8D 追蹤\n（4 筆，0311 已逾期）\n\n## 下週關注\n- B 線鋼板開孔確認結果\n- 0311 供應商回覆時程'],
  ['輸出成 Excel 放到品保週報資料夾。', '已用 excel-export 輸出「W49_品保週報_草稿.xlsx」，存到 SharePoint：品質工程部 › 週報 › 2026。\n\n檔案內含三個工作表：摘要、不良明細、8D 追蹤。'],
]

function phases(seed: number, total: number): RunPhase[] {
  const r = rng(seed)
  const queue = 80 + Math.floor(r() * 220)
  const think = Math.floor(total * (0.25 + r() * 0.15))
  const fetch = Math.floor(total * (0.2 + r() * 0.2))
  const write = total - queue - think - fetch
  return [
    { label: '排隊等候', startMs: 0, durationMs: queue },
    { label: '理解問題', startMs: queue, durationMs: think },
    { label: '取得資料', startMs: queue + think, durationMs: fetch },
    { label: '撰寫回覆', startMs: queue + think + fetch, durationMs: Math.max(write, 300) },
  ]
}

const runTotals = [9400, 6200, 7800, 5100, 4300, 3900, 14800, 8600]
const runTokens: [number, number][] = [
  [3120, 410], [3690, 320], [4180, 260], [4620, 290], [5110, 380], [5640, 170], [6020, 940], [7150, 120],
]

export const fullRuns: Run[] = turns.map(([q, a], i) => {
  const base = new Date('2026-12-03T08:53:00+08:00').getTime() + i * 6 * 60e3 + (i > 4 ? 9 * 60e3 : 0)
  const total = runTotals[i]
  return {
    id: `run-${i + 1}`,
    chatroomId: FULL_CHATROOM_ID,
    index: i + 1,
    prompt: { role: 'user', text: q, at: new Date(base).toISOString() },
    response: { role: 'agent', text: a, at: new Date(base + total).toISOString() },
    phases: phases(500 + i, total),
    totalMs: total,
    inputTokens: runTokens[i][0],
    outputTokens: runTokens[i][1],
    status: 'ok',
  }
})

const genericQ = ['可以再補充細節嗎？', '幫我整理成表格。', '這個數字的資料來源是？', '換成上週的資料再比一次。', '只看 B 線。', '幫我寫成三點摘要。', '有沒有異常需要注意？', '輸出成檔案。']

/**
 * Runs for any chatroom. The flagship chatroom has a hand-written conversation;
 * others get short synthetic ones (demo only — the real system streams them from the run log).
 */
export function runsFor(c: Chatroom): Run[] {
  if (c.id === FULL_CHATROOM_ID) return fullRuns
  const r = rng([...c.id].reduce((s, ch) => s * 33 + ch.charCodeAt(0), 5) >>> 0)
  const n = Math.min(c.runCount, 12)
  const start = new Date(c.createdAt).getTime()
  const span = Math.max(new Date(c.lastActiveAt).getTime() - start, n * 120e3)
  const perRun = Math.round(c.tokens / Math.max(c.runCount, 1))
  return Array.from({ length: n }, (_, i) => {
    const at = start + (span * i) / Math.max(n, 1)
    const total = 3000 + Math.floor(r() * 9000)
    const err = r() < 0.06
    const q = i === 0 ? c.title.replace(/。?$/, '。') : genericQ[Math.floor(r() * genericQ.length)]
    return {
      id: `${c.id}-run-${i + 1}`,
      chatroomId: c.id,
      index: i + 1,
      prompt: { role: 'user' as const, text: q, at: new Date(at).toISOString() },
      response: {
        role: 'agent' as const,
        text: err ? '（這次 run 沒有完成：取得資料時 MCP server 逾時。）' : '（demo 資料：此處為 agent 回覆內容。完整對話範例請看「W49 品保週報草稿」聊天室。）',
        at: new Date(at + total).toISOString(),
      },
      phases: phases(900 + i + n, total),
      totalMs: total,
      inputTokens: Math.round(perRun * 0.86),
      outputTokens: Math.round(perRun * 0.14),
      status: err ? ('error' as const) : ('ok' as const),
    }
  })
}
