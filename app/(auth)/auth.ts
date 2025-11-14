import { compare, hash } from 'bcrypt-ts';
import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@/lib/db/prisma';
import { authConfig } from './auth.config';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '@/lib/constants';
import type { JWT } from 'next-auth/jwt';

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
    type?: UserType;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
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
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 天
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email as string;
        const password = credentials.password as string;

        // 查询用户
        const user = await prisma.user.findUnique({
          where: { email },
        });

        // 如果用户不存在且是管理员账号,创建管理员
        if (!user) {
          if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
            const hashedPassword = await hash(password, 10);
            const newUser = await prisma.user.create({
              data: {
                email,
                password: hashedPassword,
                name: 'Admin',
              },
            });
            return {
              id: newUser.id,
              email: newUser.email,
              name: newUser.name,
              type: 'regular' as UserType,
            };
          }
          return null;
        }

        // 验证密码
        if (!user.password) {
          return null;
        }

        const passwordsMatch = await compare(password, user.password);
        if (!passwordsMatch) {
          return null;
        }

        return {
          id: user.id,
          email: user.email || '',
          name: user.name,
          type: 'regular' as UserType,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id as string;
        token.type = user.type || 'regular';
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.type = token.type as UserType;
      }
      return session;
    },
  },
});
