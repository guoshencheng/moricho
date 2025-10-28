import { compare, hash } from 'bcrypt-ts';
import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { getUser, createUser } from '@/lib/db/queries';
import { authConfig } from './auth.config';
import { DEFAULT_USERNAME, DEFAULT_PASSWORD, ADMIN_EMAIL, ADMIN_PASSWORD } from '@/lib/constants';
import type { DefaultJWT } from 'next-auth/jwt';

export type UserType = 'guest' | 'regular';

declare module 'next-auth' {
  interface Session extends DefaultSession {
    user: {
      id: string;
      type: UserType;
    } & DefaultSession['user'];
  }

  interface User {
    id?: string;
    email?: string | null;
    type: UserType;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    type: UserType;
  }
}

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {},
      async authorize({ email, password }: any) {
        // 查询用户是否已存在
        const existingUsers = await getUser(email);
        if (existingUsers.length === 0) {
          if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
            const newUser = await createUser(ADMIN_EMAIL, ADMIN_PASSWORD);
            return { ...newUser, type: 'regular' as UserType };
          }
          return null;
        }

        // 普通用户验证逻辑
        const [user] = existingUsers;

        const passwordsMatch = await compare(password, user.password || '');

        if (!passwordsMatch) return null;
        return { ...user, type: 'regular' as UserType };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.type = user.type;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.type = token.type;
      }

      return session;
    },
  },
});

