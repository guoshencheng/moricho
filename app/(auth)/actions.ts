'use server';

import { redirect } from 'next/navigation';
import { signIn } from './auth';

export type LoginActionState = {
  status: 'idle' | 'success' | 'failed' | 'invalid_data';
};

export async function login(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { status: 'invalid_data' };
  }

  try {
    await signIn('credentials', {
      email,
      password,
      redirect: false,
    });

    return { status: 'success' };
  } catch (error) {
    console.error('Login error:', error);
    return { status: 'failed' };
  }
}

export type RegisterActionState = {
  status: 'idle' | 'success' | 'failed' | 'invalid_data' | 'user_exists';
};

export async function register(
  _prevState: RegisterActionState,
  formData: FormData,
): Promise<RegisterActionState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { status: 'invalid_data' };
  }

  try {
    const { prisma } = await import('@/lib/db/prisma');
    const { hash } = await import('bcrypt-ts');
    
    // 检查用户是否已存在
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return { status: 'user_exists' };
    }

    // 创建新用户
    const hashedPassword = await hash(password, 10);
    await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
      },
    });

    // 自动登录
    await signIn('credentials', {
      email,
      password,
      redirect: false,
    });

    return { status: 'success' };
  } catch (error) {
    console.error('Register error:', error);
    return { status: 'failed' };
  }
}

