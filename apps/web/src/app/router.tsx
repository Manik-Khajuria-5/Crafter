import { createBrowserRouter } from "react-router";
import { JoinPage } from "@/routes/auth/join";
import { SignInPage } from "@/routes/auth/sign-in";
import { SignUpPage } from "@/routes/auth/sign-up";
import { BuilderPage } from "@/features/builder";
import { HomePage } from "@/routes/home";
import { NotFoundPage } from "@/routes/not-found";
import { ProjectsPage } from "@/routes/projects";
import { AdminPage } from "@/routes/admin";
import { SettingsPage } from "@/routes/settings";
import { RouteError } from "./route-error";
import { GuestOnly, RequireAuth } from "./session";
import { Shell } from "./shell";

export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      {
        element: <GuestOnly />,
        children: [
          { path: "join", element: <JoinPage /> },
          { path: "sign-in", element: <SignInPage /> },
          { path: "sign-up", element: <SignUpPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "projects", element: <ProjectsPage /> },
          { path: "projects/:projectId", element: <BuilderPage /> },
          { path: "admin", element: <AdminPage /> },
          { path: "settings", element: <SettingsPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
