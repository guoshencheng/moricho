import { compare, hash } from "bcrypt-ts";
import { prisma } from "@/lib/db/prisma";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "@/lib/constants";
import type { AuthUser } from "@/lib/auth/types";

/**
 * 复用的账号校验逻辑，供 NextAuth 与插件接口使用。
 */
export async function verifyCredentials(
	email: string,
	password: string,
): Promise<AuthUser | null> {
	if (!email || !password) {
		return null;
	}

	// 查询用户
	const user = await prisma.user.findUnique({ where: { email } });

	// 如果用户不存在且匹配管理员账号，自动创建管理员
	if (!user) {
		if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
			const hashedPassword = await hash(password, 10);
			const newUser = await prisma.user.create({
				data: { email, password: hashedPassword, name: "Admin" },
			});

			return {
				id: newUser.id,
				email: newUser.email,
				name: newUser.name,
				type: "regular",
			};
		}
		return null;
	}

	// 校验密码
	if (!user.password) {
		return null;
	}

	const passwordsMatch = await compare(password, user.password);
	if (!passwordsMatch) {
		return null;
	}

	return {
		id: user.id,
		email: user.email || "",
		name: user.name,
		type: "regular",
	};
}
