import { AppFooter } from '@/components/app-footer'
import { AppHeader } from '@/components/app-header'
import { ProfilePreview } from '@/components/profile-preview'
import { profileStickers, StickerStoreProvider } from '@/stores/stickers'

export function ProfilePage() {
  return (
    <div className='flex h-svh flex-col'>
      <AppHeader />
      <main className='min-h-0 flex-1'>
        <StickerStoreProvider value={profileStickers}>
          <ProfilePreview />
        </StickerStoreProvider>
      </main>
      <AppFooter />
    </div>
  )
}
