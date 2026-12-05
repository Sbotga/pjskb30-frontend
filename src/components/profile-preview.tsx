import { useCallback, useMemo } from 'react'
import {
  drawStill,
  ImageEditor,
  nextPaint,
  useImageEditor,
} from '@/components/image-editor'
import { ProfileSettings } from '@/components/profile-settings'
import { drawProfile, profileFontRequests } from '@/draw/b30'
import { useBackgroundImage } from '@/hooks/use-background-image'
import { useCanvasFonts } from '@/hooks/use-canvas-fonts'
import { useProfileCatalog } from '@/hooks/use-profile-catalog'
import { useProfileImage } from '@/hooks/use-profile-image'
import { useImageOptions } from '@/stores/image-options'

export function ProfilePreview() {
  const profile = useImageOptions((s) => s.profile)
  const theme = useImageOptions((s) => s.theme)
  const background = useImageOptions((s) => s.background)
  const dateFormat = useImageOptions((s) => s.dateFormat)
  const editor = useImageEditor()
  const { data, error } = useProfileCatalog(profile.region)
  const card = data?.cards.find((c) => c.id === profile.card)
  const backgroundImage = useBackgroundImage(background.image)
  const image = useProfileImage(profile, true)
  const { comment } = profile
  const fontRequests = useMemo(
    () => profileFontRequests(dateFormat, comment),
    [dateFormat, comment],
  )
  const fontsLoaded = useCanvasFonts(fontRequests)

  const draw = useCallback(
    (canvas: HTMLCanvasElement, scale: number) =>
      image
        ? drawProfile(
            canvas,
            {
              profile: { image, comment },
              theme,
              background,
              backgroundImage,
              dateFormat,
            },
            scale,
          )
        : null,
    [image, comment, theme, background, backgroundImage, dateFormat],
  )

  const renderStill = async (scale: number) => {
    await nextPaint()
    return drawStill((canvas) => draw(canvas, scale))
  }

  const placeholder = error
    ? error.message
    : !data
      ? 'Loading cards...'
      : !card
        ? 'Choose a card in the profile settings to make your profile.'
        : image
          ? null
          : 'Loading your profile...'

  return (
    <ImageEditor
      editor={editor}
      draw={draw}
      fontsLoaded={fontsLoaded}
      renderStill={renderStill}
      filename={`pjsk-profile-${new Date().toISOString().slice(0, 10)}`}
      subject='profile'
      settingsLabel='Profile settings'
      settings={() => (
        <div className='p-4'>
          <ProfileSettings standalone />
        </div>
      )}
      placeholder={placeholder}
    />
  )
}
