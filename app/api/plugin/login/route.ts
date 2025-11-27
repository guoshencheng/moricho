import { z } from "zod";
import { verifyCredentials } from "@/lib/auth/credentials";
import { createPluginToken } from "@/lib/auth/plugin-token";

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const loginSchema = z.object({
	email: z.string().trim().email(),
	password: z.string().min(1),
});

export const dynamic = "force-dynamic";

export async function OPTIONS() {
	return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(request: Request) {
	try {
		const body = await request.json();
		const { email, password } = loginSchema.parse(body);

		const user = await verifyCredentials(email, password);
		if (!user) {
			return new Response("Unauthorized", { status: 401, headers: corsHeaders });
		}

		const token = await createPluginToken({
			userId: user.id,
			email: user.email,
			name: user.name,
			type: user.type,
		});

		return Response.json(
			{
				token,
				user: {
					id: user.id,
					email: user.email,
					name: user.name,
				},
			},
			{ status: 200, headers: corsHeaders },
		);
	} catch (error) {
		if (error instanceof z.ZodError) {
			return Response.json(
				{ message: "Invalid payload", issues: error.issues },
				{ status: 400, headers: corsHeaders },
			);
		}

		console.error("[Plugin Login] error:", error);
		return new Response("Internal Server Error", {
			status: 500,
			headers: corsHeaders,
		});
	}
}
