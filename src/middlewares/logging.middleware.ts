import { createMiddleware } from "@tanstack/react-start";

export const loggingMiddleware = createMiddleware({
	type: "function",
}).server(async ({ next, method, serverFnMeta }) => {
	const startedAt = Date.now();
	try {
		return await next();
	} finally {
		if (process.env.NODE_ENV !== "production") {
			const elapsed = Date.now() - startedAt;
			console.info(`[serverFn] ${method} ${serverFnMeta.name} (${elapsed}ms)`);
		}
	}
});
