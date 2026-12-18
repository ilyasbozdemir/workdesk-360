import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { KomisyonAtamaTable } from '../KomisyonAtamaTable'
import { sanitizeGorevName } from '../useKomisyonAtama'

describe('KomisyonAtamaTable & sanitizeGorevName (#107)', () => {
  it('Yeni Üye Ekle tıklandığında onAddRow event nesnesi ile çağrılmaz', () => {
    const onAddRow = vi.fn()
    render(
      <KomisyonAtamaTable
        rows={[
          {
            sira: 1,
            gorev: 'Komisyon Başkanı',
            personelId: null,
            belgedeGoster: true
          }
        ]}
        personeller={[]}
        onPersonelChange={vi.fn()}
        onGorevChange={vi.fn()}
        onToggleBelgedeGoster={vi.fn()}
        onAddRow={onAddRow}
        onRemoveRow={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Yeni Görevli Ekle/i }))
    expect(onAddRow).toHaveBeenCalledTimes(1)
    expect(onAddRow).toHaveBeenCalledWith()
  })

  it('sanitizeGorevName nesne veya [object Object] geldiğinde varsayılan görevi döner', () => {
    expect(sanitizeGorevName({ type: 'click' })).toBe('Üye')
    expect(sanitizeGorevName('[object Object]')).toBe('Üye')
    expect(sanitizeGorevName('   ')).toBe('Üye')
    expect(sanitizeGorevName('Muayene Üyesi')).toBe('Muayene Üyesi')
  })
})
