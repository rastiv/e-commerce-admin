import { useState } from 'react'
import { Ellipsis, Pencil, Plus, Star, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MAX_ADDRESSES } from 'shopdesk-shared/customers'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useLabels } from '@/hooks/use-labels'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { AddressDialog } from './address-dialog'
import { customerName } from './customer-badges'
import type { CustomerAddress, CustomerWithAddresses } from '@/types/customers'

type CustomerAddressesProps = {
  customer: CustomerWithAddresses
  canEdit: boolean
  isPending: boolean
  // Saves all of them, and resolves to whether that went well
  onSave: (addresses: Array<CustomerAddress>) => Promise<boolean>
}

// One default address, as long as there are any
const withDefault = (addresses: Array<CustomerAddress>) =>
  addresses.some(({ isDefault }) => isDefault)
    ? addresses
    : addresses.map((address, index) => ({ ...address, isDefault: !index }))

export function CustomerAddresses({
  customer,
  canEdit,
  isPending,
  onSave,
}: CustomerAddressesProps) {
  const { t } = useTranslation(['customers', 'common'])
  const { countryLabel } = useLabels()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  // The dialog keeps its address while it closes, so it can animate out
  const [dialog, setDialog] = useState<{
    open: boolean
    address?: CustomerAddress
  }>({ open: false })
  const { addresses } = customer

  if (!customer.registeredAt) {
    return (
      <p className="text-muted-foreground text-sm">{t('page.guestAddress')}</p>
    )
  }

  const handleSave = async (saved: CustomerAddress) => {
    const next = saved.id
      ? addresses.map((address) => (address.id === saved.id ? saved : address))
      : [...addresses, saved]
    if (await onSave(withDefault(next))) {
      setDialog((current) => ({ ...current, open: false }))
    }
  }

  const handleDelete = async ({ id, address, city }: CustomerAddress) => {
    const confirmed = await confirm({
      title: t('addresses.deleteTitle'),
      description: (
        <strong className="font-semibold">
          {[address, city].filter(Boolean).join(', ')}
        </strong>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) {
      onSave(withDefault(addresses.filter((other) => other.id !== id)))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {addresses.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('page.noAddresses')}</p>
      ) : (
        <ul aria-label={t('page.addresses')} className="divide-y">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 flex-col gap-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{customerName(address)}</span>
                  {address.isDefault && (
                    <Badge variant="outline">{t('addresses.default')}</Badge>
                  )}
                </div>
                {address.address && <span>{address.address}</span>}
                <span>
                  {[address.postalCode, address.city].filter(Boolean).join(' ')}
                  , {countryLabel(address.country)}
                </span>
                {address.phone && (
                  <span className="text-muted-foreground">{address.phone}</span>
                )}
              </div>
              {canEdit && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        className="data-popup-open:bg-muted text-muted-foreground -mt-1.5 flex size-8 shrink-0"
                      />
                    }
                  >
                    <Ellipsis />
                    <span className="sr-only">
                      {t('addresses.menu', { city: address.city })}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => setDialog({ open: true, address })}
                    >
                      <Pencil />
                      {t('actions.edit')}
                    </DropdownMenuItem>
                    {!address.isDefault && (
                      <DropdownMenuItem
                        onClick={() =>
                          onSave(
                            addresses.map((other) => ({
                              ...other,
                              isDefault: other.id === address.id,
                            })),
                          )
                        }
                      >
                        <Star />
                        {t('addresses.makeDefault')}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => handleDelete(address)}
                    >
                      <Trash />
                      {t('actions.delete')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && addresses.length < MAX_ADDRESSES && (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setDialog({ open: true })}
        >
          <Plus />
          {t('addresses.add')}
        </Button>
      )}
      {canEdit && (
        <AddressDialog
          // A fresh form for each address
          key={dialog.address?.id ?? 'new'}
          open={dialog.open}
          onClose={() => setDialog((current) => ({ ...current, open: false }))}
          customer={customer}
          address={dialog.address}
          isPending={isPending}
          onSave={handleSave}
        />
      )}
      {confirmDialog}
    </div>
  )
}
