import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { getTranslations } from 'next-intl/server'

export const metadata: Metadata = { title: 'Terms of Service' }

export default async function TermsPage({ params }: { params: { locale: string } }) {
  setRequestLocale(params.locale)
  const t = await getTranslations({ locale: params.locale, namespace: 'legal' })
  const zh = params.locale === 'zh'
  return (
    <div className="container max-w-2xl py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t('termsTitle')}</h1>
      <div className="mt-6 space-y-4 text-sm leading-6 text-muted-foreground">
        {zh ? (
          <>
            <p>TrendPick 提供的数据来自公开榜单的聚合与估算，仅供选品参考，不构成任何商业建议。数据的准确性与时效性以原始平台为准。</p>
            <p>商品价格、排名与增长率可能存在延迟或误差。使用本数据进行采购决策产生的风险由使用者自行承担。</p>
            <p>禁止利用本服务进行自动化高频抓取、转售数据或任何违反原始平台服务条款的行为。</p>
            <p>开源部署者需自行遵守所在地区与数据源地区的法律法规，包括版权与数据合规要求。</p>
          </>
        ) : (
          <>
            <p>TrendPick data is aggregated and estimated from public bestseller charts for research reference only, and does not constitute commercial advice. Accuracy and freshness are defined by the original platforms.</p>
            <p>Prices, ranks, and growth rates may be delayed or imprecise. Any purchasing decision made using this data is at your own risk.</p>
            <p>Automated high-frequency harvesting, data resale, or any activity violating the source platforms&apos; terms of service is prohibited.</p>
            <p>Self-hosters are responsible for complying with laws in their region and the data sources&apos; regions, including copyright and data regulations.</p>
          </>
        )}
      </div>
    </div>
  )
}
