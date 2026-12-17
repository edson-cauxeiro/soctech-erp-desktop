import { useState } from 'react';

import { cn } from '@/lib/utils';
import { RhAtividadesManager } from './RhAtividadesManager';
import { RhIndependentesManager } from './RhIndependentesManager';

type Tab = 'independentes' | 'atividades';

export default function RhIndependentesWrapper() {
  const [tab, setTab] = useState<Tab>('independentes');

  return (
    <div className="space-y-4" data-testid="rh-v4-independentes">
      <div className="border-b border-border" role="tablist" aria-label="Independentes e atividades">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'independentes'}
          onClick={() => setTab('independentes')}
          className={cn(
            'border-b-2 px-4 py-2 text-sm font-medium transition-colors',
            tab === 'independentes'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Independentes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'atividades'}
          onClick={() => setTab('atividades')}
          className={cn(
            'border-b-2 px-4 py-2 text-sm font-medium transition-colors',
            tab === 'atividades'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          Atividades
        </button>
      </div>

      {tab === 'independentes' ? <RhIndependentesManager /> : <RhAtividadesManager />}
    </div>
  );
}
