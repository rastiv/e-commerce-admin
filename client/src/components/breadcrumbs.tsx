import { Link, useMatches } from '@tanstack/react-router'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './ui/breadcrumb'

type BreadcrumbsProps = {
  className?: string
}

export function Breadcrumbs({ className = '' }: BreadcrumbsProps) {
  const matches = useMatches()

  const crumbs = matches
    .filter((match) => match.loaderData)
    .map((item: any) => item.loaderData.crumbs)
    .flat()

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList>
        {crumbs.map((item, index) => (
          <BreadcrumbItem key={index}>
            {index < crumbs.length - 1 ? (
              <>
                <BreadcrumbLink
                  asChild
                  className="max-w-20 truncate md:max-w-none"
                >
                  <Link to={item.pathname} search={item.search ?? {}}>
                    {item.label}
                  </Link>
                </BreadcrumbLink>
                <BreadcrumbSeparator />
              </>
            ) : (
              <BreadcrumbPage className="max-w-20 truncate md:max-w-none">
                {item.label}
              </BreadcrumbPage>
            )}
          </BreadcrumbItem>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
