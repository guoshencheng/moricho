'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { signIn, useSession } from 'next-auth/react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();

  useEffect(() => {
    if (session) {
      const redirectUrl = searchParams.get('redirectUrl') || '/';
      router.push(redirectUrl);
    }
  }, [session, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    await signIn('credentials', {
      email,
      password,
      redirect: true,
      callbackUrl: searchParams.get('redirectUrl') || '/',
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md p-8 space-y-8 rounded-lg border">
        <div className="text-center">
          <h1 className="text-2xl font-bold">🎨 moricho</h1>
          <p className="text-muted-foreground">绘本故事生成器</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium">用户名</label>
            <Input id="email" name="email" type="text" required placeholder="guest" />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium">密码</label>
            <Input id="password" name="password" type="password" required placeholder="iamguest123" />
          </div>

          <button
            type="submit"
            className="w-full py-2 px-4 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            登录
          </button>

          <div className="text-center text-sm text-muted-foreground">
            没有账号？
            <a href="/register" className="text-primary hover:underline ml-1">
              立即注册
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md p-8 space-y-8 rounded-lg border">
          <div className="text-center">
            <h1 className="text-2xl font-bold">🎨 moricho</h1>
            <p className="text-muted-foreground">绘本故事生成器</p>
          </div>
          <div className="text-center text-muted-foreground">加载中...</div>
        </div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}

