import { auth } from "@/app/(auth)/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
	const { pathname } = req.nextUrl;
	const isLoggedIn = !!req.auth;

	// 允许访问认证相关路由
	if (pathname.startsWith("/api/auth")) {
		return NextResponse.next();
	}

	// 插件接口使用独立的 token 校验,在路由内处理
	if (pathname.startsWith("/api/plugin")) {
		return NextResponse.next();
	}

	const isAuthPage = ["/login", "/register"].includes(pathname);

	// 未登录且不在认证页面,重定向到登录页
	if (!isLoggedIn && !isAuthPage) {
		const redirectUrl = encodeURIComponent(pathname);
		return NextResponse.redirect(
			new URL(`/login?redirectUrl=${redirectUrl}`, req.url),
		);
	}

	// 已登录且在认证页面,重定向到首页
	if (isLoggedIn && isAuthPage) {
		return NextResponse.redirect(new URL("/", req.url));
	}

	return NextResponse.next();
});

export const config = {
	matcher: ["/", "/story/:path*", "/api/:path*", "/login", "/register"],
};
