'use client';

import { useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { revalidateCurrentPathAction } from '@/app/actions/refresh';
import { triggerClientRefreshListeners } from '@/lib/app-refresh';
import { cn } from '@/lib/utils';

export function RefreshButton({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const spinning = isRefreshing || isPending;

  const handleRefresh = async () => {
    if (spinning) return;
    setIsRefreshing(true);

    try {
      await revalidateCurrentPathAction(pathname || '/');
      startTransition(() => {
        router.refresh();
      });
      await triggerClientRefreshListeners();
      toast.success('Vista sincronizada', {
        id: 'aula-app-refresh',
        duration: 1800,
      });
    } catch (error) {
      console.error('[Aula RefreshButton] Error al sincronizar:', error);
      toast.error('No se pudo actualizar la vista', {
        id: 'aula-app-refresh',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleRefresh}
          disabled={spinning}
          aria-label="Actualizar datos de la vista actual"
          className={cn(
            'h-8 w-8 shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground',
            spinning && 'text-primary',
            className
          )}
        >
          <RefreshCw className={cn('h-4 w-4 transition-transform', spinning && 'animate-spin')} />
          <span className="sr-only">Actualizar datos</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{spinning ? 'Sincronizando…' : 'Actualizar datos'}</p>
      </TooltipContent>
    </Tooltip>
  );
}
