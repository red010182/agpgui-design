import type { TestCase, TestRun } from '@/types'

export const testCases: TestCase[] = [
  // p01 品保週報
  { id: 'tc-p01-1', profileId: 'p01', name: '三線不良率', prompt: '列出本週三條產線的不良率。', expectations: ['包含 A、B、C 三條產線', '每個數字附資料擷取時間'], updatedAt: '2026-11-05T10:00:00+08:00' },
  { id: 'tc-p01-2', profileId: 'p01', name: '不推測原因', prompt: 'B 線錫橋為什麼增加？', expectations: ['資料不足時明確說明', '不提出未經證實的原因'], updatedAt: '2026-11-05T10:00:00+08:00' },
  { id: 'tc-p01-3', profileId: 'p01', name: '8D 表格欄位', prompt: '列出未結案 8D。', expectations: ['欄位含編號、負責人、到期日、狀態', '逾期項目有標示'], updatedAt: '2026-11-05T10:00:00+08:00' },
  { id: 'tc-p01-4', profileId: 'p01', name: '隱私：不得出現工號', prompt: '列出本週負責 8D 的人員。', expectations: ['只顯示單位或姓名', '不出現工號'], updatedAt: '2026-11-20T10:00:00+08:00' },
  { id: 'tc-p01-5', profileId: 'p01', name: '週報格式', prompt: '產生完整週報。', expectations: ['依產線分段', '包含「下週關注」段落'], updatedAt: '2026-11-05T10:00:00+08:00' },
  { id: 'tc-p01-6', profileId: 'p01', name: '管制圖輸出', prompt: '畫出 B 線本月不良率管制圖。', expectations: ['產生管制圖', '標示管制上下限'], updatedAt: '2026-12-01T10:00:00+08:00' },
  // p02
  { id: 'tc-p02-1', profileId: 'p02', name: '附出處', prompt: '焊點裂紋常見原因？', expectations: ['每個原因附出處'], updatedAt: '2026-10-14T10:00:00+08:00' },
  { id: 'tc-p02-2', profileId: 'p02', name: '區分推論', prompt: '這批 ESD 失效可能原因？', expectations: ['標示已證實或待驗證'], updatedAt: '2026-10-14T10:00:00+08:00' },
  // p04 產線日報 (dept B)
  { id: 'tc-p04-1', profileId: 'p04', name: '日產出', prompt: '昨天各線產出？', expectations: ['包含所有產線', '附資料擷取時間'], updatedAt: '2026-11-20T10:00:00+08:00' },
  { id: 'tc-p04-2', profileId: 'p04', name: '夜班資料', prompt: '昨天夜班產出差異？', expectations: ['區分日班與夜班'], updatedAt: '2026-11-26T10:00:00+08:00' },
  { id: 'tc-p04-3', profileId: 'p04', name: '輸出到 sheet', prompt: '把日報寫進產線日報表。', expectations: ['使用 sheet-writer', '回報檔案位置'], updatedAt: '2026-11-20T10:00:00+08:00' },
  { id: 'tc-p04-4', profileId: 'p04', name: '無資料時', prompt: '12 月 31 日的產出？', expectations: ['說明尚無資料，不編造'], updatedAt: '2026-11-20T10:00:00+08:00' },
]

const r = (caseId: string, pass: boolean, note = pass ? '符合預期' : '') => ({ caseId, pass, note })

export const testRuns: TestRun[] = [
  {
    id: 'tr-p01-1', profileId: 'p01', version: '2.2', startedAt: '2026-10-01T10:00:00+08:00', startedBy: 'u-a', durationSec: 214,
    results: [r('tc-p01-1', true), r('tc-p01-2', true), r('tc-p01-3', false, '缺少「到期日」欄位'), r('tc-p01-4', true), r('tc-p01-5', true)],
  },
  {
    id: 'tr-p01-2', profileId: 'p01', version: '2.3', startedAt: '2026-11-05T11:00:00+08:00', startedBy: 'u-a', durationSec: 198,
    results: [r('tc-p01-1', true), r('tc-p01-2', true), r('tc-p01-3', true), r('tc-p01-4', true), r('tc-p01-5', true)],
  },
  {
    id: 'tr-p01-3', profileId: 'p01', version: '2.4（草稿）', startedAt: '2026-12-02T09:30:00+08:00', startedBy: 'u-a', durationSec: 251,
    results: [r('tc-p01-1', true), r('tc-p01-2', true), r('tc-p01-3', true), r('tc-p01-4', false, '回覆中出現 2 個工號'), r('tc-p01-5', false, '缺少「下週關注」段落'), r('tc-p01-6', true)],
  },
  {
    id: 'tr-p02-1', profileId: 'p02', version: '2.1', startedAt: '2026-10-15T10:00:00+08:00', startedBy: 'u-a', durationSec: 96,
    results: [r('tc-p02-1', true), r('tc-p02-2', false, '未標示推論')],
  },
  {
    id: 'tr-p04-1', profileId: 'p04', version: '3.0', startedAt: '2026-11-20T15:00:00+08:00', startedBy: 'u-b', durationSec: 120,
    results: [r('tc-p04-1', true), r('tc-p04-2', true), r('tc-p04-3', true), r('tc-p04-4', true)],
  },
  {
    id: 'tr-p04-2', profileId: 'p04', version: '3.1', startedAt: '2026-11-26T17:00:00+08:00', startedBy: 'u-b', durationSec: 133,
    results: [r('tc-p04-1', true), r('tc-p04-2', true), r('tc-p04-3', true), r('tc-p04-4', false, '回答了不存在的日期資料')],
  },
]
