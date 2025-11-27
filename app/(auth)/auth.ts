import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db/prisma";
import { authConfig } from "./auth.config";
import { verifyCredentials } from "@/lib/auth/credentials";
import type { UserType } from "@/lib/auth/types";
import type { JWT } from "next-auth/jwt";

declare module "next-auth" {
	interface Session extends DefaultSession {
		user: {
			id: string;
			type: UserType;
		} & DefaultSession["user"];
	}

	interface User {
		id?: string;
		email?: string | null;
		type?: UserType;
	}
}

declare module "next-auth/jwt" {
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
		strategy: "jwt",
		maxAge: 30 * 24 * 60 * 60, // 30 天
	},
	providers: [
		Credentials({
			credentials: {
				email: { label: "Email", type: "text" },
				password: { label: "Password", type: "password" },
			},
			async authorize(credentials) {
				const email = credentials?.email as string | undefined;
				const password = credentials?.password as string | undefined;
				const user = await verifyCredentials(email || "", password || "");

				if (!user) {
					return null;
				}

				return user;
			},
		}),
	],
	callbacks: {
		async jwt({ token, user, trigger }) {
			if (user) {
				token.id = user.id as string;
				token.type = user.type || "regular";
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
