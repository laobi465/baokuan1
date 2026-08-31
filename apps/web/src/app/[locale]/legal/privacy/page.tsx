import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { getTranslations } from 'next-intl/server'

export const metadata: Metadata = { title: 'Privacy Policy' }

export default async function PrivacyPage({ params }: { params: { locale: string } }) {
  setRequestLocale(params.locale)
  const t = await getTranslations({ locale: params.locale, namespace: 'legal' })
  const en = params.locale === 'zh'
  return (
    <div className="container max-w-2xl py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t('privacyTitle')}</h1>
      <div className="mt-6 space-y-4 text-sm leading-6 text-muted-foreground">
        {en ? (
          <>
            <p>TrendPick 仅收集展示海外电商平台公开榜单数据，用于选品分析。我们不存储任何支付信息。</p>
            <p>注册用户仅提供邮箱与密码（密码经 bcrypt 哈希存储），用于收藏与筛选同步。我们不向第三方出售用户数据。</p>
            <p>抓取数据来源为各平台公开发布页面，遵循 robots 与频率限制。如数据源要求下架，我们将在收到通知后处理。</p>
            <p>Cookie 仅用于会话与语言偏好，不用于广告跟踪。可通过浏览器设置清除。</p>
            <p>自部署版本（开源部署）的数据全部保存在部署者自己的数据库中，本项目不回传任何遥测。</p>
          </>
        ) : (
          <>
            <p>TrendPick aggregates publicly published bestseller charts from overseas e-commerce platforms for product research. We never store payment information.</p>
            <p>Registered users provide only an email and password (bcrypt-hashed) used to sync favorites and saved filters. We do not sell user data to third parties.</p>
            <p>Scraped data comes from publicly published pages, respecting robots directives and rate limits. We honor takedown requests from data sources.</p>
            <p>Cookies are used only for session and language preference, never for ad tracking. Clear them anytime in your browser settings.</p>
            <p>Self-hosted (open-source) deployments keep all data in the operator&apos;s own database. This project phones home with zero telemetry.</p>
          </>
        )}
      </div>
    </div>
  )
}
