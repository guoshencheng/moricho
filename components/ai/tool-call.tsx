import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

export interface ToolSource {
  title: string;
  url?: string;
}

export interface ToolCallProps {
  name: string;
  status: 'running' | 'success' | 'error';
  description?: string;
  sources?: ToolSource[];
}

export function ToolCall({ name, status, description, sources }: ToolCallProps) {
  return (
    <div className="rounded-lg border bg-card p-4 text-sm">
      <div className="flex items-center gap-2">
        <Badge>Tool</Badge>
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground">— {status === 'running' ? '执行中' : status === 'success' ? '完成' : '失败'}</span>
      </div>
      {description ? (
        <p className="mt-2 text-muted-foreground">{description}</p>
      ) : null}
      {status === 'running' ? (
        <div className="mt-3 flex items-center gap-2">
          <Skeleton className="h-2 w-24" />
          <Skeleton className="h-2 w-16" />
        </div>
      ) : null}
      {sources && sources.length > 0 ? (
        <div className="mt-3">
          <Separator className="my-2" />
          <div className="text-xs text-muted-foreground">来源</div>
          <ul className="mt-1 list-disc pl-5">
            {sources.map((s, i) => (
              <li key={`${s.title}-${i}`}>
                {s.url ? (
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                    {s.title}
                  </a>
                ) : (
                  s.title
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}


