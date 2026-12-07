import type { GoldenProfile, ProfileContent, SignoffRequest } from '@/types'

const SONNET = 'claude-sonnet-5-5'
const HAIKU = 'claude-haiku-5-5'

const reportV1: ProfileContent = {
  mcpServers: ['sharepoint', 'mes-query', 'excel-export'],
  skills: ['excel-parse', 'chart-render', 'ocr'],
  agentsMd: `# 報表助理

你負責把產線與品質資料整理成週報。

## 原則
- 數字一律標示資料來源與擷取時間
- 不推測沒有資料支持的原因
- 表格欄位使用公司標準命名

## 輸出
1. 本週摘要（三句以內）
2. 關鍵指標表
3. 異常清單與負責單位`,
  harnessPodSize: 'S',
  sandboxSize: 'S',
  models: [{ model: SONNET, monthlyQuota: 1_000_000 }],
}

const reportV2: ProfileContent = {
  ...reportV1,
  mcpServers: ['sharepoint', 'mes-query', 'excel-export', 'jira'],
  skills: ['excel-parse', 'chart-render', 'ocr', 'pdf-merge'],
  agentsMd: `${reportV1.agentsMd}
4. 待追蹤的 Jira 項目（附連結）

## 隱私
- 報表中不得出現個人工號`,
  models: [{ model: SONNET, monthlyQuota: 1_500_000 }],
}

const reportV3: ProfileContent = {
  ...reportV2,
  mcpServers: ['sharepoint', 'mes-query', 'jira', 'sheet-writer'],
  skills: ['excel-parse', 'chart-render', 'pdf-merge'],
  models: [
    { model: SONNET, monthlyQuota: 1_500_000 },
    { model: HAIKU, monthlyQuota: 3_000_000 },
  ],
}

const researchV1: ProfileContent = {
  mcpServers: ['confluence', 'patent-search', 'intranet-search'],
  skills: ['cite-check', 'summarize'],
  agentsMd: `# 研究助理

協助工程師蒐集與整理技術資料。

## 原則
- 每個結論都要附上出處
- 區分「文件明確寫到」與「推論」
- 不提供未經驗證的規格數值`,
  harnessPodSize: 'M',
  sandboxSize: 'M',
  models: [{ model: SONNET, monthlyQuota: 3_000_000 }],
}

const researchV2: ProfileContent = {
  ...researchV1,
  mcpServers: ['confluence', 'patent-search', 'intranet-search', 'datasheet-db'],
  skills: ['cite-check', 'summarize', 'table-extract'],
}

export const researchV3Proposed: ProfileContent = {
  ...researchV2,
  mcpServers: ['confluence', 'intranet-search', 'datasheet-db', 'lab-notebook'],
  skills: ['cite-check', 'summarize', 'table-extract', 'experiment-log'],
  agentsMd: `${researchV2.agentsMd}

## 實驗紀錄
- 引用實驗數據時，附上 lab notebook 編號`,
}

const actionV1: ProfileContent = {
  mcpServers: ['mes-write', 'erp-query', 'notify'],
  skills: ['form-fill', 'approval-check'],
  agentsMd: `# 工單執行

依使用者指示建立或更新工單。

## 原則
- 任何寫入前先複誦內容並取得使用者確認
- 只能操作使用者有權限的工單
- 失敗時說明原因，不自動重試`,
  harnessPodSize: 'S',
  sandboxSize: 'S',
  models: [{ model: SONNET, monthlyQuota: 1_000_000 }],
}

const actionV2: ProfileContent = {
  ...actionV1,
  mcpServers: ['mes-write', 'erp-query', 'notify', 'spc-query'],
  skills: ['form-fill', 'approval-check', 'rollback-guard'],
  harnessPodSize: 'M',
}

export const goldens: GoldenProfile[] = [
  {
    id: 'g-report',
    name: '報表助理',
    type: 'report',
    role: 'mfg',
    description: '把產線與品質資料整理成週報、月報。',
    versions: [
      { major: 1, content: reportV1, summary: '建立報表助理樣板。', publishedAt: '2026-03-10T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-report-1' },
      { major: 2, content: reportV2, summary: '加入 Jira 連線與 PDF 合併；每月 token 配額提高到 150 萬；報表不得出現工號。', publishedAt: '2026-07-01T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-report-2' },
      { major: 3, content: reportV3, summary: '以 sheet-writer 取代 excel-export；移除 OCR；新增輕量模型處理大量摘要。', publishedAt: '2026-11-18T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-report-3' },
    ],
  },
  {
    id: 'g-research',
    name: '研究助理',
    type: 'research',
    role: 'ee',
    description: '協助工程師查找文件、規格與專利，並附上出處。',
    versions: [
      { major: 1, content: researchV1, summary: '建立研究助理樣板。', publishedAt: '2026-02-20T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-research-1' },
      { major: 2, content: researchV2, summary: '加入元件規格資料庫與表格擷取。', publishedAt: '2026-08-05T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-research-2' },
    ],
  },
  {
    id: 'g-action',
    name: '工單執行',
    type: 'action',
    role: 'pe',
    description: '依指示建立、更新工單，寫入前一律先確認。',
    versions: [
      { major: 1, content: actionV1, summary: '建立工單執行樣板。', publishedAt: '2026-04-15T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-action-1' },
      { major: 2, content: actionV2, summary: '加入 SPC 查詢與回復保護；執行資源加大到 M。', publishedAt: '2026-09-22T10:00:00+08:00', publishedBy: 'u-admin', requestId: 'req-g-action-2' },
    ],
  },
]

/** Signoff history for golden versions (all published) plus one in review. */
export function goldenRequests(): SignoffRequest[] {
  const out: SignoffRequest[] = []
  for (const g of goldens) {
    for (const v of g.versions) {
      const pub = new Date(v.publishedAt)
      const sub = new Date(pub.getTime() - 3 * 864e5)
      const appr = new Date(pub.getTime() - 1 * 864e5)
      out.push({
        id: v.requestId!,
        kind: v.major === 1 ? 'golden-create' : 'golden-major',
        targetType: 'golden',
        targetId: g.id,
        proposedVersion: `v${v.major}`,
        content: v.content,
        note: v.summary,
        status: 'published',
        submittedBy: 'u-admin',
        submittedAt: sub.toISOString(),
        approverId: 'u-admin-mgr',
        externalId: `SO-26-${String(1000 + out.length * 7).padStart(5, '0')}`,
        events: [
          { at: sub.toISOString(), type: 'submitted', by: 'u-admin' },
          { at: appr.toISOString(), type: 'approved', by: 'u-admin-mgr', comment: '同意。' },
          { at: pub.toISOString(), type: 'published', by: 'u-admin' },
        ],
      })
    }
  }
  out.push({
    id: 'req-g-research-3',
    kind: 'golden-major',
    targetType: 'golden',
    targetId: 'g-research',
    proposedVersion: 'v3',
    content: researchV3Proposed,
    note: '以實驗紀錄系統取代專利檢索（專利檢索改由法務窗口提供）；新增實驗紀錄 skill。',
    status: 'in-review',
    submittedBy: 'u-admin',
    submittedAt: '2026-12-01T14:20:00+08:00',
    approverId: 'u-admin-mgr',
    externalId: 'SO-26-01388',
    events: [{ at: '2026-12-01T14:20:00+08:00', type: 'submitted', by: 'u-admin' }],
  })
  return out
}
