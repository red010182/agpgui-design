import { createFileRoute, redirect } from '@tanstack/react-router'

/** Lineage was merged into Golden Profiles. */
export const Route = createFileRoute('/_authenticated/lineage/$goldenId')({
  beforeLoad: () => {
    throw redirect({ to: '/goldens' })
  },
})
