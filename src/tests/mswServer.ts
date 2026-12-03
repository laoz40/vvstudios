import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const mswServer = setupServer(
	http.post("https://oauth2.googleapis.com/token", () =>
		HttpResponse.json({
			access_token: "vitest-google-access-token",
			expires_in: 3600,
			token_type: "Bearer"
		})
	)
);
