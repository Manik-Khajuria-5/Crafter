import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3001" });

export const googleSignIn = () =>
  authClient.signIn.social({ provider: "google", callbackURL: `${window.location.origin}/projects` });
