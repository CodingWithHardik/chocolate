import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth } from "better-auth/plugins";

export const auth = betterAuth({
    plugins: [
        genericOAuth({
            config: [
                {
                    providerId: "hackclub",
                    discoveryUrl: "https://auth.hackclub.com/.well-known/openid-configuration",
                    clientId: process.env.HACKCLUB_CLIENT_ID!,
                    clientSecret: process.env.HACKCLUB_CLIENT_SECRET!,
                    scopes: ["openid", "profile", "email", "name"],
                    redirectURI: ""
                },
            ],
        }),
        nextCookies(),
  ],
})