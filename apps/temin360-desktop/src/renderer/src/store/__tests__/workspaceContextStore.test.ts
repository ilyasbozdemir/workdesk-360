// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  toggleRoleSelection,
  type KamuUserRole
} from '../workspaceContextStore'

describe('toggleRoleSelection (elle çoklu rol seçimi)', () => {
  it('seçili olmayan rolü listeye ekler', () => {
    const res = toggleRoleSelection(['satin_alma'], 'muhasebe')
    expect(res).toEqual(['satin_alma', 'muhasebe'])
  })

  it('seçili rolü çıkarır', () => {
    const res = toggleRoleSelection(['satin_alma', 'muhasebe'], 'satin_alma')
    expect(res).toEqual(['muhasebe'])
  })

  it('son kalan rol çıkarılamaz (en az bir yetki korunur)', () => {
    const res = toggleRoleSelection(['admin'], 'admin')
    expect(res).toEqual(['admin'])
  })

  it('birden fazla rolü bağımsız olarak seçebilir', () => {
    let roles: KamuUserRole[] = ['satin_alma']
    roles = toggleRoleSelection(roles, 'mali_hizmetler')
    roles = toggleRoleSelection(roles, 'harcama_yetkilisi')
    expect(roles).toEqual(['satin_alma', 'mali_hizmetler', 'harcama_yetkilisi'])
  })

  it('sonucu kanonik tanım sırasında döner', () => {
    const res = toggleRoleSelection(['admin', 'satin_alma'], 'muhasebe')
    expect(res).toEqual(['satin_alma', 'muhasebe', 'admin'])
  })
})
