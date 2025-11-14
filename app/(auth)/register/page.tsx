'use client';

import { Suspense, useEffect, useActionState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { useSession } from 'next-auth/react';
import { register, type RegisterActionState } from '../actions';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const [state, formAction, isPending] = useActionState<RegisterActionState, FormData>(
    register,
    { status: 'idle' }
  );

  useEffect(() => {
    if (session) {
      const redirectUrl = searchParams.get('redirectUrl') || '/';
      router.push(redirectUrl);
    }
  }, [session, router, searchParams]);

  useEffect(() => {
    if (state.status === 'success') {
      const redirectUrl = searchParams.get('redirectUrl') || '/';
      router.push(redirectUrl);
    }
  }, [state.status, router, searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md p-8 space-y-8 rounded-lg border">
        <div className="text-center">
          <h1 className="text-2xl font-bold">🎨 moricho</h1>
          <p className="text-muted-foreground">注册新账号</p>
        </div>

        <form action={formAction} className="space-y-4">
          {state.status === 'user_exists' && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">
              该邮箱已被注册
            </div>
          )}
          {state.status === 'failed' && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">
              注册失败，请重试
            </div>
          )}
          {state.status === 'invalid_data' && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">
              请填写所有必填字段
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium">邮箱</label>
            <Input 
              id="email" 
              name="email" 
              type="email" 
              required 
              placeholder="your@email.com"
              disabled={isPending}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium">密码</label>
            <Input 
              id="password" 
              name="password" 
              type="password" 
              required 
              placeholder="至少6个字符"
              minLength={6}
              disabled={isPending}
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2 px-4 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? '注册中...' : '注册'}
          </button>

          <div className="text-center text-sm text-muted-foreground">
            已有账号？
            <a href="/login" className="text-primary hover:underline ml-1">
              立即登录
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md p-8 space-y-8 rounded-lg border">
          <div className="text-center">
            <h1 className="text-2xl font-bold">🎨 moricho</h1>
            <p className="text-muted-foreground">注册新账号</p>
          </div>
          <div className="text-center text-muted-foreground">加载中...</div>
        </div>
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
