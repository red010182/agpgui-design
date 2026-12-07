export function SkipToMain() {
  return (
    <a
      className={`fixed top-0 inset-s-4 z-999 -translate-y-20 bg-primary px-4 py-2 text-sm font-medium whitespace-nowrap text-primary-foreground opacity-95 shadow-sm transition hover:bg-primary/90 focus:translate-y-3 focus:transform focus-visible:ring-1 focus-visible:ring-ring`}
      href='#content'
    >
      跳到主要內容
    </a>
  )
}
