import { createBrowserRouter } from "react-router";
import { SignInPage } from "@/routes/auth/sign-in";
import { SignUpPage } from "@/routes/auth/sign-up";
import { HomePage } from "@/routes/home";
import { NotFoundPage } from "@/routes/not-found";
import { Shell } from "./shell";

export const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "sign-in", element: <SignInPage /> },
      { path: "sign-up", element: <SignUpPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
