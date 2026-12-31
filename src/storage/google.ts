import { Capacitor, registerPlugin } from '@capacitor/core'
import { api, server } from './api'
import { sensitive } from './verify'
const google = registerPlugin<{
  select(options: { clientId: string; nonce: string }): Promise<{ token: string }>
}>('GoogleIdentity')
export function supportsGoogle() {
  if (Capacitor.getPlatform() === 'web')
    return (
      location.protocol === 'https:' &&
      !!import.meta.env.VITE_GOOGLE_CLIENT_ID &&
      location.origin === import.meta.env.VITE_API_URL
    )
  return (
    Capacitor.getPlatform() === 'android' &&
    !!import.meta.env.VITE_GOOGLE_CLIENT_ID &&
    server().startsWith('https://') &&
    server() === import.meta.env.VITE_API_URL
  )
}
export async function googleProof() {
  if (!supportsGoogle()) throw Error('Google sign-in is unavailable for this server.')
  const challenge = await api<{ clientId: string; nonce: string }>('google/nonce', 'POST', {})
  if (challenge.clientId !== import.meta.env.VITE_GOOGLE_CLIENT_ID)
    throw Error('This build uses a different Google client.')
  const { token } =
    Capacitor.getPlatform() === 'web'
      ? await (await import('./googleWeb')).selectWeb(challenge)
      : await google.select(challenge)
  return { nonce: challenge.nonce, token }
}
export async function linkGoogle(owner: string, password: string, remove: boolean) {
  const proof = remove ? {} : await googleProof()
  await sensitive('google/link', 'POST', { ...proof, password, remove }, owner)
}
