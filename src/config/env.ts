/**
 * Isomorphic / client-safe environment configuration.
 * File ini aman di-import di server (SSR) maupun browser.
 * Variabel publik yang diekspos ke browser wajib berawalan `VITE_` via `import.meta.env`.
 */
const getClientEnv = () => {
	const isBrowser = typeof window !== "undefined";

	return {
		APP_URL:
			import.meta.env.VITE_APP_URL ??
			(isBrowser ? window.location.origin : "http://localhost:3000"),
		MODE: import.meta.env.MODE,
		DEV: import.meta.env.DEV,
		PROD: import.meta.env.PROD,
	} as const;
};

export const env = getClientEnv();

export type Env = typeof env;
