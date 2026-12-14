import whatsapp from '@/assets/social/whatsapp.svg'
import instagram from '@/assets/social/instagram.svg'
import facebook from '@/assets/social/facebook.svg'
import tiktok from '@/assets/social/tiktok.svg'
import type { PublicDesignBranding } from '@/data/repositories/DesignRepository'
import { BottomSheetMenu } from '@/ui/components/BottomSheetMenu'

const socialIcons = { whatsapp, instagram, facebook, tiktok }
const socialNames = { whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' }

export function BusinessSheet({ branding, onClose }: { branding: PublicDesignBranding; onClose: () => void }) {
  return <BottomSheetMenu title="Negocio" onClose={onClose}>
    <div className="mt-6 text-center">
      {branding.logoUrl && <img src={branding.logoUrl} alt={`Logotipo de ${branding.businessName}`} className="mx-auto h-24 w-24 rounded-full border border-border bg-neutral object-cover p-1" />}
      <h3 className="mt-5 font-display text-2xl font-bold">{branding.businessName}</h3>
      {branding.activity && <p className="mt-2 text-sm text-muted">{branding.activity}</p>}
      {branding.slogan && <p className="mt-4 font-display text-lg font-semibold">{branding.slogan}</p>}
      {branding.description && <p className="mx-auto mt-3 max-w-xl whitespace-pre-line text-sm leading-6 text-muted">{branding.description}</p>}
      {!!branding.socialLinks?.length && <div className="mt-7 flex flex-wrap justify-center gap-5" aria-label="Redes sociales">
        {branding.socialLinks.map(({ network, url }) => <a key={network} href={url} target="_blank" rel="noopener noreferrer" aria-label={socialNames[network]} title={socialNames[network]} className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral transition hover:bg-border"><img src={socialIcons[network]} alt="" className="h-7 w-7" /></a>)}
      </div>}
    </div>
  </BottomSheetMenu>
}
