import { type ReactNode, useEffect, useRef } from 'react'

/**
 * The team panel on a phone: a sheet from the bottom over the dimmed page. A modal `<dialog>`, so
 * focus stays inside and returns to the team that opened it; Esc or a tap outside closes it.
 */
export function TeamSheet(props: { label: string; onClose: () => void; children: ReactNode }) {
  const { label, onClose, children } = props
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // Focus the panel, not its first button: a touch screen would draw a ring around that one.
    dialog?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      dialog?.close()
    }
  }, [])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard closes it with Esc (onCancel).
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-lg border-t border-rule-2 bg-paper-2 px-4 pt-2 pb-6 text-ink backdrop:bg-banner/70"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // A tap on the backdrop reaches the dialog itself, a tap inside reaches its children.
      onClick={(e) =>
        e.target === ref.current && e.clientY < e.currentTarget.offsetTop && onClose()
      }
    >
      <span className="mx-auto mb-3 block h-1 w-10 rounded-sm bg-rule-2" aria-hidden="true" />
      {children}
    </dialog>
  )
}
