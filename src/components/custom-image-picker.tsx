import { CUSTOM_IMAGES, type CustomImage } from '@/lib/custom-images'

interface CustomImagePickerProps {
  busy: boolean
  onPick: (image: CustomImage) => void
}

export function CustomImagePicker({ busy, onPick }: CustomImagePickerProps) {
  return (
    <div className='grid h-[min(18rem,50svh)] auto-rows-max grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5'>
      {CUSTOM_IMAGES.map((image) => (
        <button
          key={image.id}
          type='button'
          disabled={busy}
          onClick={() => onPick(image)}
          className='grid min-w-0 justify-items-center gap-1 rounded-md p-2 text-xs hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60'
        >
          <img
            src={image.url}
            alt=''
            draggable={false}
            className='aspect-square w-full max-w-20 object-contain'
          />
          <span className='max-w-full text-center break-words'>
            {image.name}
          </span>
        </button>
      ))}
    </div>
  )
}
