import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import type { AgentProfile } from '@/types'
import { deptOf, departments, personName } from '@/data/people'
import {
  behindBy,
  canSeeExecution,
  changeStage,
  currentVersion,
  baseMajor,
  devAgent,
  latestMajor,
  prodAgent,
  profileLife,
  roleInfo,
  waited,
} from '@/lib/domain'
import { useApp } from '@/stores/app-store'
import { AgentStatusChip, DevChip, ProfileLifeChip, StageChip, VersionTag } from '@/components/agp/chips'
import { DataBlock } from '@/components/agp/data-block'
import { NoAccess } from '@/components/agp/no-access'
import { Page } from '@/components/agp/page'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

/** Profiles = configuration with its own lifecycle. Runtime numbers live on Agents. */
export function ProfileList() {
  const profiles = useApp((s) => s.profiles)
  const role = useApp((s) => s.role)
  const [q, setQ] = useState('')
  const info = roleInfo(role)
  const match = (p: AgentProfile) => !q || p.label.includes(q)
  const mine = info.dept ? profiles.filter((p) => p.dept === info.dept && match(p)) : []
  const others = profiles.filter((p) => p.dept !== info.dept && match(p))

  const head = (
    <TableHeader>
      <TableRow>
        <TableHead>名稱</TableHead>
        <TableHead>profile 狀態</TableHead>
        <TableHead>版本</TableHead>
        <TableHead>golden</TableHead>
        <TableHead>設定變更</TableHead>
        <TableHead>agent</TableHead>
      </TableRow>
    </TableHeader>
  )

  return (
    <Page
      title='Agent Profiles'
      crumbs={[{ label: 'Agent Profiles' }]}
      meta={
        <span>
          profile 是設定，有自己的生命週期（草稿 → 審核中 → 生效）。第一次生效後才會建立 agent；agent 的執行狀況在「Agents」。要建立新的 profile，到 Golden Profiles 挑一個 golden。
        </span>
      }
      actions={
        <div className='relative'>
          <Search className='pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder='搜尋名稱' aria-label='搜尋 profile' className='h-9 w-64 ps-8' />
        </div>
      }
    >
      <div className='space-y-4'>
        {info.dept && (
          <DataBlock
            title={`${deptOf(info.dept).name}（我的部門）`}
            isEmpty={mine.length === 0}
            empty={{
              title: q ? '沒有符合搜尋的 profile' : '部門還沒有 profile',
              body: q ? '換個關鍵字試試。' : '到 Golden Profiles 挑一個 golden，按「用這個 golden 建立 profile」。',
              action: !q && (
                <Link to='/goldens' className='text-sm font-medium text-primary underline'>
                  前往 Golden Profiles
                </Link>
              ),
            }}
          >
            <div className='overflow-x-auto'>
              <Table className='min-w-[960px]'>
                {head}
                <TableBody>
                  {mine.map((p) => (
                    <Row key={p.id} p={p} />
                  ))}
                </TableBody>
              </Table>
            </div>
          </DataBlock>
        )}

        <DataBlock
          title={info.dept ? '其他部門' : `全部部門（${departments.length} 個）`}
          isEmpty={others.length === 0}
          empty={{ title: '沒有符合搜尋的 profile', body: '換個關鍵字試試。' }}
        >
          {info.dept && <p className='border-b px-4 py-2 text-xs text-muted-foreground'>其他部門的 profile 可以瀏覽設定與版本；agent 執行狀況只有該部門可以查看。</p>}
          <div className='overflow-x-auto'>
            <Table className='min-w-[960px]'>
              {head}
              <TableBody>
                {others.map((p) => (
                  <Row key={p.id} p={p} />
                ))}
              </TableBody>
            </Table>
          </div>
        </DataBlock>
      </div>
    </Page>
  )
}

function Row({ p }: { p: AgentProfile }) {
  const goldens = useApp((s) => s.goldens)
  const requests = useApp((s) => s.requests)
  const agents = useApp((s) => s.agents)
  const role = useApp((s) => s.role)
  const g = goldens.find((x) => x.id === p.goldenId)!
  const cur = currentVersion(p)
  const behind = behindBy(p, g)
  const { stage, request } = changeStage(p, requests)
  const life = profileLife(p, requests)
  const agent = prodAgent(p, agents)
  const dev = devAgent(p, agents)
  const see = canSeeExecution(role, p)
  return (
    <TableRow>
      <TableCell>
        <Link to='/profiles/$profileId' params={{ profileId: p.id }} search={{}} className='font-medium underline-offset-4 hover:underline'>
          {p.label}
        </Link>
        <p className='text-xs text-muted-foreground'>{deptOf(p.dept).name}</p>
      </TableCell>
      <TableCell>
        <ProfileLifeChip life={life} />
      </TableCell>
      <TableCell>{cur ? <VersionTag v={cur.version} /> : <span className='text-muted-foreground'>未核准</span>}</TableCell>
      <TableCell>
        <span className='text-sm'>
          {g.name} v{baseMajor(p)}
        </span>
        {behind > 0 && <p className='text-xs text-warning-fg'>有新版 v{latestMajor(g)}</p>}
      </TableCell>
      <TableCell>
        {stage === 'none' ? (
          <span className='text-muted-foreground'>—</span>
        ) : (
          <div className='space-y-0.5'>
            <StageChip stage={stage} version={request?.proposedVersion} />
            {stage === 'in-review' && request && (
              <p className='text-xs text-muted-foreground'>
                等 {personName(request.approverId)} · {waited(request.submittedAt)}
              </p>
            )}
          </div>
        )}
      </TableCell>
      <TableCell>
        {agent ? (
          see ? (
            <Link to='/agents/$agentId' params={{ agentId: agent.id }} className='inline-flex items-center gap-2 whitespace-nowrap hover:underline'>
              <AgentStatusChip status={agent.status} />
              <span className='font-mono text-xs text-muted-foreground'>{agent.agentId}</span>
              {agent.version && agent.version !== cur?.version && <span className='text-xs text-warning-fg'>執行 {agent.version}</span>}
            </Link>
          ) : (
            <NoAccess label='無權限查看' />
          )
        ) : (
          <span className='inline-flex items-center gap-2 text-xs text-muted-foreground'>
            生效後才會建立
            {see && dev && (
              <Link to='/agents/$agentId' params={{ agentId: dev.id }} className='inline-flex items-center gap-1 hover:underline'>
                <DevChip /> 試跑中
              </Link>
            )}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}
