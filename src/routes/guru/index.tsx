import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/guru/")({
	beforeLoad: () => {
		throw redirect({ to: "/guru/dashboard" });
	},
});
