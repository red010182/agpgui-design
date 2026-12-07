import type { Agent, Chatroom, ProfileContent } from '@/types'
import { NOW } from '@/data/people'

/** whole days between agent creation and NOW (0 = created today) */
function ageDays(a: Agent) {
  return Math.max(0, Math.floor((NOW.getTime() - new Date(a.createdAt).getTime()) / 864e5))
}

function hashOf(s: string) {
  return [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0
}

/** Synthetic daily run counts for the last 14 days (oldest → today). Derived from chatroom count so it stays plausible. */
export function dailyRuns(a: Agent, chatrooms: Chatroom[]): number[] {
  const mine = chatrooms.filter((c) => c.agentId === a.id)
  let seed = hashOf(a.id)
  const r = () => {
    seed = (Math.imul(seed ^ (seed >>> 13), 1103515245) + 12345) >>> 0
    return seed / 4294967296
  }
  const base = a.kind === 'dev' ? 3 : Math.max(2, Math.round(mine.length * 0.7))
  return Array.from({ length: 14 }, (_, i) => {
    const weekday = (i + 4) % 7 // 2026-11-21 was a Saturday; keep weekends low
    const weekend = weekday === 5 || weekday === 6
    let n = Math.round(base * (weekend ? 0.25 : 0.8 + r() * 0.6))
    if (13 - i > ageDays(a)) n = 0 // no runs before the agent existed (dev agents, freshly published ones)
    if (a.kind === 'dev' && i < 13) n = 0
    if (a.status === 'disabled') n = 0
    if (a.status === 'paused') n = Math.round(n * 0.35) // existing chatrooms keep running
    return n
  })
}

/** Tokens used this month (Dec 1–4) per model; deterministic share of quota, one agent near its limit. */
export function monthTokens(a: Agent, content: ProfileContent) {
  const h = hashOf(a.id)
  const fresh = ageDays(a) < 4 // created this month (Dec 1–4): only a sliver used
  const base = a.kind === 'dev' || fresh ? 0.01 + ageDays(a) * 0.01 : a.profileId === 'p01' ? 0.84 : 0.12 + (h % 30) / 100
  const frac = a.status === 'disabled' ? 0.02 : a.status === 'paused' ? base * 0.4 : base
  return content.models.map((m, i) => ({ model: m.model, used: Math.round(m.monthlyQuota * frac * (i === 0 ? 1 : 0.6)), quota: m.monthlyQuota }))
}

/** Operational health for the last 7 days (synthetic, deterministic per agent). */
export function health(a: Agent) {
  const h = hashOf(a.id)
  const errorRate = a.profileId === 'p04' ? 0.064 : 0.004 + (h % 22) / 1000 // 產線日報 is the noisy one
  const p50 = 3.2 + (h % 40) / 10
  const p90 = p50 * (1.9 + (h % 7) / 10)
  return { errorRate, p50, p90 }
}
