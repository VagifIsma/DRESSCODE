import { useState } from 'react'
import { useApp } from './controller'
export function IdentityEditor() {
  const { v, patch, session, close, notify } = useApp()
  const [name, setName] = useState(v.profile.name),
    [avatar, setAvatar] = useState(v.profile.avatar),
    [blurb, bio] = useState(v.profile.intro ?? ''),
    [busy, set] = useState(false),
    [error, warn] = useState('')
  async function choose(file: File) {
    set(true)
    warn('')
    try {
      if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type) || file.size > 8 * 1024 * 1024)
        throw Error()
      const image = await createImageBitmap(file)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 240
        const size = Math.min(image.width, image.height)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw Error()
        ctx.drawImage(
          image,
          (image.width - size) / 2,
          (image.height - size) / 2,
          size,
          size,
          0,
          0,
          240,
          240,
        )
        const src = canvas.toDataURL('image/jpeg', 0.83)
        if (src.length > 160000) throw Error()
        setAvatar(src)
      } finally {
        image.close()
      }
    } catch {
      warn('Select a JPEG, PNG or WebP photo up to 8 MB.')
    } finally {
      set(false)
    }
  }
  return (
    <div className="drawer-body">
      <p>
        Your photo, name and introduction stay in your private wardrobe. Only your member code and any
        public style bio appear in Explore.
      </p>
      {avatar && (
        <>
          <img alt="Profile preview" className="monogram" src={avatar} />
          <button className="text-link" onClick={() => setAvatar(undefined)}>
            Remove photo
          </button>
        </>
      )}
      <label className="field">
        Profile photo
        <input
          type="file"
          accept="image/jpeg,image/webp,image/png"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void choose(file)
            e.target.value = ''
          }}
        />
      </label>
      <label className="field">
        Display name
        <input maxLength={48} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        Introduction
        <textarea maxLength={150} value={blurb} onChange={(e) => bio(e.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button
        disabled={busy}
        className="primary full"
        onClick={async () => {
          set(true)
          try {
            if (
              !patch((s) => ({
                ...s,
                profile: { ...s.profile, avatar, name: name.trim(), intro: blurb.trim() || undefined },
              })) ||
              !(await session.flush())
            )
              throw Error()
            close()
            notify('Profile saved')
          } catch {
            warn('Could not save your profile. Check storage and try again.')
          } finally {
            set(false)
          }
        }}
      >
        Save profile
      </button>
    </div>
  )
}
