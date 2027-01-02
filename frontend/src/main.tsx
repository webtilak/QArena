import RouteFailure from "./RouteFailure"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter, RouterProvider } from "react-router-dom"

import "@fontsource-variable/inter"
import "@fontsource-variable/space-grotesk"

import "./index.css"
import App from "./App"

const router = createBrowserRouter([{ path: "*", element: <App />, errorElement: <RouteFailure /> }])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)