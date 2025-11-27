export type UserType = "guest" | "regular";

export interface AuthUser {
	id: string;
	email: string;
	name?: string | null;
	type: UserType;
}
