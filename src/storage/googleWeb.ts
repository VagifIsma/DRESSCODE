type GoogleIdentity = {
  initialize: (options: {
    client_id: string
    nonce: string
    callback: (result: { credential: string }) => void
  }) => void
  renderButton: (container: HTMLElement, options: Record<string, string>) => void
}
const client = () =>
  (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id
async function load() {
  if (!client())
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      const timer = setTimeout(() => reject(Error('Google did not respond.')), 12000)
      script.onload = () => {
        clearTimeout(timer)
        resolve()
      }
      script.onerror = () => {
        clearTimeout(timer)
        reject(Error('Google sign-in is unavailable.'))
      }
      document.head.append(script)
    })
  const sdk = client()
  if (!sdk) throw Error('Google sign-in is unavailable.')
  return sdk
}
export async function selectWeb({ clientId, nonce }: { clientId: string; nonce: string }) {
  const sdk = await load()
  return new Promise<{ token: string }>((resolve, reject) => {
    const modal = document.createElement('dialog'),
      slot = document.createElement('div'),
      cancel = document.createElement('button')
    cancel.textContent = 'Cancel'
    cancel.className = 'text-link'
    modal.setAttribute('aria-label', 'Google sign-in')
    modal.append(slot, cancel)
    document.body.append(modal)
    const timer = setTimeout(() => modal.close(), 150000)
    modal.onclose = () => {
      clearTimeout(timer)
      modal.remove()
      reject(Error('Google sign-in cancelled.'))
    }
    cancel.onclick = () => modal.close()
    modal.showModal()
    try {
      sdk.initialize({
        client_id: clientId,
        nonce,
        callback: ({ credential }) => {
          if (modal.open) {
            resolve({ token: credential })
            modal.close()
          }
        },
      })
      sdk.renderButton(slot, { type: 'standard', size: 'large', theme: 'outline' })
    } catch {
      modal.close()
    }
  })
}
