/** Display info for MCP servers. `tokens` = estimated tokens the server's tool definitions add to every conversation. */
export type McpInfo = { title: string; description: string; tokens: number }

export const mcpCatalog: Record<string, McpInfo> = {
  confluence: { title: 'Confluence', description: '搜尋與讀取 Confluence 空間的頁面與附件。', tokens: 2400 },
  'datasheet-db': { title: '元件規格書資料庫', description: '依料號查詢元件 datasheet 的參數與版本。', tokens: 1800 },
  'erp-query': { title: 'ERP 查詢', description: '唯讀查詢料件、庫存、採購單與工單。', tokens: 3100 },
  'excel-export': { title: 'Excel 匯出', description: '把表格結果輸出成 .xlsx 檔供下載。', tokens: 900 },
  'intranet-search': { title: '內網搜尋', description: '全文搜尋公司內網公告、規章與表單。', tokens: 1500 },
  jira: { title: 'Jira', description: '查詢、建立與更新 Jira issue。', tokens: 4200 },
  'lab-notebook': { title: '電子實驗記錄', description: '讀取實驗記錄本的實驗條件與結果。', tokens: 2000 },
  'mes-query': { title: 'MES 查詢', description: '唯讀查詢產線批次、站點與良率紀錄。', tokens: 3300 },
  'mes-write': { title: 'MES 寫入', description: '在 MES 開立異常單、更新批次狀態（會寫入系統）。', tokens: 2700 },
  notify: { title: '通知', description: '發送 Email 或 Teams 訊息給指定人員或群組。', tokens: 700 },
  'patent-search': { title: '專利檢索', description: '檢索國內外專利全文與引用關係。', tokens: 2200 },
  sharepoint: { title: 'SharePoint', description: '讀取 SharePoint 文件庫的文件與清單。', tokens: 2600 },
  'sheet-writer': { title: '試算表寫入', description: '在共用試算表新增或更新資料列。', tokens: 1200 },
  'spc-query': { title: 'SPC 查詢', description: '查詢統計製程管制圖與管制界限。', tokens: 1900 },
}

export const mcpInfo = (id: string): McpInfo =>
  mcpCatalog[id] ?? { title: id, description: '（沒有說明）', tokens: 1500 }
