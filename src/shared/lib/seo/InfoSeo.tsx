import type {Metadata} from 'next'
import {getLocale, getTranslations} from 'next-intl/server'
import {SITE_URL} from './siteUrl'
import Link from 'next/link'

type Tool = 'lecture' | 'storage' | 'pdf-to-test' | 'chess'
type FAQ = {q: string; a: string}[]

function toolPath(tool: Tool) {
  return tool === 'lecture' ? '/lecture' : '/info-' + tool
}

async function toolData(tool: Tool) {
  const keys = {
    lecture: ['lectureLanding','metaTitle','metaDescription'],
    storage: ['StorageLanding','meta_title','meta_description'],
    'pdf-to-test': ['PdfInfoPage','seo_title','seo_description'],
    chess: ['chess.landing','meta_title','meta_description'],
  } as const
  const [namespace, titleKey, descriptionKey] = keys[tool]
  const t = await getTranslations(namespace)
  const faq: FAQ = tool === 'lecture' ? t.raw('seo.faq') :
    Array.from({length: tool === 'pdf-to-test' ? 4 : 6}, (_, i) => {
      const n = i + 1
      if (tool === 'chess') return {q: t(`q${n}`), a: t(`a${n}`)}
      return {q: t(`faq${n}_q`), a: t(`faq${n}_a`)}
    })
  return {name: t(titleKey), description: t(descriptionKey), faq, url: SITE_URL + toolPath(tool)}
}

export async function infoMetadata(tool: Tool): Promise<Metadata> {
  const {name, description, url} = await toolData(tool)
  const siteName = tool === 'chess' ? 'GoodChess' : 'GoodWorker'
  const title = name + ' | ' + siteName
  const images = [{url: SITE_URL + '/social/' + tool + '.png', width: 1200, height: 630, alt: name}]
  return {
    title: {absolute: title}, description, alternates: {canonical: url},
    openGraph: {title, description, url, type: 'website', siteName, images},
    twitter: {card: 'summary_large_image', title, description, images},
  }
}

export async function InfoSeo({tool}: {tool: Tool}) {
  const {name, description, faq, url} = await toolData(tool)
  const inLanguage = await getLocale()
  const t = await getTranslations('LandingPage')
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {'@type': 'WebApplication', name, description, url, inLanguage,
        applicationCategory: 'EducationalApplication', operatingSystem: 'Web'},
      {'@type': 'FAQPage', inLanguage, mainEntity: faq.map(({q, a}) => ({
        '@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a},
      }))},
    ],
  }
  const links = [
    ['/teachers', t('btn_find_teacher')],
    ['/lecture', t('sub_lecture')], ['/info-storage', t('sub_more_storage')],
    ['/info-pdf-to-test', 'PDF → ' + t('sub_pdf_to')], ['/info-chess', t('sub_more_chess')],
  ]
  if (tool === 'chess') links.unshift(['/teachers/chess', t('chessTutor')])
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema).replace(/</g, '\\u003c')}} />
    <nav aria-label="GoodWorker" style={{display:'flex',justifyContent:'center',flexWrap:'wrap',padding:'32px 20px',fontSize:15}}>
      {links.filter(([href]) => href !== toolPath(tool)).map(([href, label]) =>
        <Link key={href} href={href} prefetch={false} style={{display:'inline-block',padding:'8px 14px',color:'inherit',textDecoration:'underline',textUnderlineOffset:4}}>{label}</Link>)}
    </nav>
  </>
}
