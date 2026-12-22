import { secureHeaders } from "hono/secure-headers";

/**
 * Security headers of every response, API and web build alike. The CSP fits the Vite build: no inline script
 * or style, `blob:` images for the file input preview. The app is served over plain HTTP on a LAN, hence no
 * HSTS and no `upgrade-insecure-requests`: TLS, if any, belongs to a reverse proxy.
 */
export const securityHeaders = secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", "blob:"],
    fontSrc: ["'self'"],
    connectSrc: ["'self'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
  },
  xFrameOptions: "DENY",
  strictTransportSecurity: false,
});
