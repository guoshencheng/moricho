'use server';

import { redirect } from 'next/navigation';
import { signIn } from './auth';
import { DEFAULT_USERNAME, DEFAULT_PASSWORD } from '@/lib/constants';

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
    const { getUser, createUser } = await import('@/lib/db/queries');
    const users = await getUser(email);

    if (users.length > 0) {
      return { status: 'user_exists' };
    }

    await createUser(email, password);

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

