import { Link, useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { lastListSearch } from '@/lib/last-list'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './ui/breadcrumb'
import type { CommonKey } from '@/lib/i18n'

// A route loader returns its crumbs. A fixed label is a translation key,
// translated on render, so it follows a change of language. A label from
// the data, such as a user's name, is shown as it is.
export type Crumb = {
  pathname: string
} & (
  { labelKey: CommonKey; label?: never } | { label: string; labelKey?: never }
)

type BreadcrumbsProps = {
  className?: string
}

export function Breadcrumbs({ className = '' }: BreadcrumbsProps) {
  const { t } = useTranslation()
  const matches = useMatches()

  const crumbs = matches.flatMap(
    (match) =>
      (match.loaderData as { crumbs?: Array<Crumb> } | undefined)?.crumbs ?? [],
  )

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {crumbs.map((item, index) => (
          <BreadcrumbItem key={index}>
            {index < crumbs.length - 1 ? (
              <>
                <BreadcrumbLink
                  className="max-w-20 truncate md:max-w-none"
                  render={
                    <Link
                      to={item.pathname}
                      // Back to the list as it was left
                      search={lastListSearch(item.pathname) as never}
                    />
                  }
                >
                  {item.labelKey ? t(item.labelKey) : item.label}
                </BreadcrumbLink>
                <BreadcrumbSeparator />
              </>
            ) : (
              <BreadcrumbPage className="max-w-20 truncate md:max-w-none">
                {item.labelKey ? t(item.labelKey) : item.label}
              </BreadcrumbPage>
            )}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
