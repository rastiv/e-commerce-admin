import swaggerUrl from 'swagger-ui-dist/swagger-ui-bundle.js?url'
import './docs.css'

// The page /docs: the description of the API from openapi.json, shown with
// Swagger UI. It is a page of its own (docs.html), so its styles and its code
// do not reach the app.

// As chosen in the app (theme-context.tsx), or else as the system
const theme = localStorage.getItem('theme')
const isDark =
  theme === 'dark' ||
  (theme !== 'light' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches)
document.documentElement.classList.toggle('dark-mode', isDark)

// The library comes bundled and minified, so the build only copies its file and
// does not work through it again. It is a plain script, which leaves
// SwaggerUIBundle on the window.
await new Promise((resolve, reject) => {
  const script = document.createElement('script')
  script.src = swaggerUrl
  script.onload = resolve
  script.onerror = reject
  document.head.append(script)
})

const Nothing = () => null

window.SwaggerUIBundle({
  url: '/openapi.json',
  domNode: document.getElementById('docs'),
  // Its default sends the address of the file to validator.swagger.io
  validatorUrl: null,
  docExpansion: 'list',
  defaultModelsExpandDepth: 0,
  displayRequestDuration: true,
  plugins: [
    {
      // The session is an HttpOnly cookie, which a form cannot fill in. The
      // browser sends it by itself after signing in to the app.
      wrapComponents: {
        authorizeBtn: () => Nothing,
        authorizeOperationBtn: () => Nothing,
      },
    },
  ],
})
