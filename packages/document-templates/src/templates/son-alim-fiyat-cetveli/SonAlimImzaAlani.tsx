import React from 'react';
import { PersonelCard } from '../../document/ApprovalSignature';

interface ImzaKutusuProps {
  adSoyad?: string;
  unvan?: string;
  nameField: string;
  unvanField: string;
  rol: string;
}

function ImzaKutusu({ adSoyad, unvan, nameField, unvanField, rol }: ImzaKutusuProps) {
  return (
    <div style={{ textAlign: 'center', minWidth: '160px' }}>
      <PersonelCard
        adSoyad={adSoyad}
        unvan={unvan}
        align="center"
        marginTop={0}
        marginBottom={4}
        nameField={nameField}
        unvanField={unvanField}
      />
      <div style={{ fontSize: '8pt', color: '#666' }}>{rol}</div>
    </div>
  );
}

/** Sağda tek Hazırlayan imza kutusu */
export function SonAlimImzaAlani({ data }: { data: Record<string, any> }) {
  const hazirlayanAd = data.hazirlayanPersonelAdi || data.hazirlayanAdi || data.personelAdi;
  const hazirlayanUnvan = data.hazirlayanPersonelUnvan || data.hazirlayanUnvan || data.personelUnvan;

  return (
    <div style={{ marginTop: '30px', pageBreakInside: 'avoid' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'flex-start',
          width: '100%',
        }}
      >
        <ImzaKutusu
          adSoyad={hazirlayanAd}
          unvan={hazirlayanUnvan}
          nameField="hazirlayanPersonelAdi"
          unvanField="hazirlayanPersonelUnvan"
          rol="Hazırlayan"
        />
      </div>
    </div>
  );
}
