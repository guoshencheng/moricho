import { decode, encode } from "next-auth/jwt";
import type { AuthUser } from "@/lib/auth/types";

const PLUGIN_JWT_SALT = process.env.PLUGIN_JWT_SALT || "plugin-extension";
const DEFAULT_MAX_AGE = 30 * 24 * 60 * 60; // 30 天

export interface PluginTokenPayload {
	userId: string;
	email?: string | null;
	name?: string | null;
	type?: AuthUser["type"];
}

function getAuthSecret() {
	const secret = process.env.AUTH_SECRET;
	if (!secret) {
		throw new Error("AUTH_SECRET is not configured");
	}
	return secret;
}

export async function createPluginToken(payload: PluginTokenPayload) {
	return encode({
		token: payload,
		secret: getAuthSecret(),
		salt: PLUGIN_JWT_SALT,
		maxAge: DEFAULT_MAX_AGE,
	});
}

export async function verifyPluginToken(
	token: string | null,
): Promise<PluginTokenPayload | null> {
	if (!token) {
		return null;
	}

	return decode<PluginTokenPayload>({
		token,
		secret: getAuthSecret(),
		salt: PLUGIN_JWT_SALT,
	});
}
