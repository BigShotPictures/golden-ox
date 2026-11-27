import { describe, it } from "node:test";
import { RuleTester } from "oxlint/plugins-dev";
import plugin from "./plugin.ts";

RuleTester.describe = describe;
RuleTester.it = it;

type Case = RuleTester.ValidTestCase;
type InvalidCase = RuleTester.InvalidTestCase;

const tester = new RuleTester();
const valid = (code: string, extra: Partial<Case> = {}): Case => ({ code, filename: "src/file.tsx", ...extra });
const invalid = (code: string, extra: Partial<InvalidCase> = {}): InvalidCase => ({ errors: 1, ...valid(code, extra) });
const run = (name: string, tests: RuleTester.TestCases) => tester.run(name, plugin.rules[name], tests);

const page = { filename: "app/page.tsx" };
const layout = { filename: "app/layout.tsx" };
const nextConfig = { filename: "next.config.ts" };
const cookies = { options: [{ cookieAllowList: ["session"] }] };
const publicEnv = { options: [{ allow: ["NEXT_PUBLIC_SITE_URL"] }] };
const urlImports = { ...nextConfig, options: [{ urlImports: ["https://cdn.skypack.dev"] }] };
const securityHeaders = (frameOptions: string) => `export default {
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "Content-Security-Policy", value: "default-src 'self'" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "X-Frame-Options", value: "${frameOptions}" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] }];
  },
};`;

run("bfcache-integrity-no-unload-listeners", {
  valid: [valid(`window.addEventListener("pagehide", save);`), valid(`window.onpagehide = save;`)],
  invalid: [invalid(`window.addEventListener("unload", save);`), invalid(`window.onbeforeunload = save;`)],
});

run("bfcache-integrity-require-noopener-attribute", {
  valid: [valid(`window.open(url, "_blank", "noopener");`), valid(`window.open(url, "_top", "noreferrer");`), valid(`dialog.open(url);`)],
  invalid: [invalid(`window.open(url);`), invalid(`window.open(url, "_blank", "popup");`)],
});

run("no-assign-window-location", {
  valid: [valid(`router.push("/login");`), valid(`const href = window.location.href;`)],
  invalid: [invalid(`window.location.href = "/login";`), invalid(`location = url;`)],
});

run("no-cors-headers", {
  valid: [valid(`headers.set("Content-Type", "text/html");`)],
  invalid: [invalid(`headers.set("Access-Control-Allow-Origin", "*");`), invalid("headers.append(`Access-Control-${type}`, '*');")],
});

run("no-dangerous-html", {
  valid: [valid(`const html = element.innerHTML;`), valid(`element.textContent = text;`)],
  invalid: [
    invalid(`element.innerHTML = html;`),
    invalid(`element.insertAdjacentHTML("beforeend", html);`),
    invalid(`new DOMParser().parseFromString(html, "text/html");`),
    invalid(`const a = <div dangerouslySetInnerHTML={{ __html: html }} />;`),
    invalid(`const a = <iframe srcDoc={html} />;`),
  ],
});

run("set-cookie-validation", {
  valid: [
    valid(`cookies().set("session", token);`, cookies),
    valid(`document.cookie = "session=1; Path=/";`, cookies),
    valid("response.setHeader('Set-Cookie', `session=${token}`);", cookies),
    valid(`cache.set("tracking", id);`, cookies),
  ],
  invalid: [
    invalid(`cookies().set("tracking", id);`, cookies),
    invalid(`(await cookies()).set({ name: "tracking", value: id });`, cookies),
    invalid(`document.cookie = "tracking=1";`, cookies),
    invalid(`headers.append("Set-Cookie", value);`, cookies),
    invalid(`cookies().set("session", token);`),
  ],
});

run("no-serial-async-calls", {
  valid: [
    valid(`async function load() { const user = await getUser(); const posts = await getPosts(user.id); return posts; }`),
    valid(`async function load() { const user = await getUser(); log(user); const posts = await getPosts(); return posts; }`),
  ],
  invalid: [invalid(`async function load() { const user = await getUser(); const posts = await getPosts(); return [user, posts]; }`)],
});

run("no-unnecessary-prop-spreading", {
  valid: [valid(`const a = <Header {...props} />;`)],
  invalid: [invalid(`const a = <Header {...{ foo }} />;`)],
});

run("require-docs-on-exported-functions", {
  valid: [
    valid(`/** Adds two numbers. */\nexport function add(a: number, b: number) { return a + b; }`),
    valid(`/** Returns one. */\nconst one = () => 1;\nexport default one;`),
    valid(`function local() {}\nexport const value = 1;`),
    valid(`export { add } from "./add";`),
  ],
  invalid: [
    invalid(`export function add(a: number, b: number) { return a + b; }`),
    invalid(`const one = function () { return 1; };\nexport default one;`),
    invalid(`// Returns one.\nexport const one = () => 1;`),
    invalid(`function add() {}\nexport { add };`),
  ],
});

run("typescript-only", {
  valid: [valid(`export {};`, { filename: "src/add.ts" }), valid(`export default {};`, { filename: "next.config.js" })],
  invalid: [invalid(`export {};`, { filename: "src/add.js" }), invalid(`export {};`, { filename: "src/add.jsx" })],
});

run("nextjs-no-async-page", {
  valid: [
    valid(`export const dynamic = "force-static";\nexport default async function Page() { return <div />; }`, page),
    valid(`export default async function Card() { return <div />; }`, { filename: "src/card.tsx" }),
    valid(`export async function generateMetadata() { return {}; }\nexport default function Page() { return <div />; }`, page),
  ],
  invalid: [
    invalid(`export default async function Page() { return <div />; }`, page),
    invalid(`const Auth = async () => <div />;\nexport default function Page() { return <Auth />; }`, page),
  ],
});

run("nextjs-no-async-layout", {
  valid: [valid(`export default async function Page() { return <div />; }`, page)],
  invalid: [invalid(`export default async function Layout() { return <div />; }`, layout)],
});

run("nextjs-no-before-interactive", {
  valid: [valid(`const a = <Script src="/a.js" strategy="lazyOnload" />;`)],
  invalid: [invalid(`const a = <Script src="/a.js" strategy="beforeInteractive" />;`)],
});

run("nextjs-no-dynamic-auto", {
  valid: [valid(`export const dynamic = "force-static";`)],
  invalid: [invalid(`export const dynamic = "force-dynamic";`)],
});

run("nextjs-require-explicit-dynamic", {
  valid: [
    valid(`export const dynamic = "error";\nexport default function Page() { return null; }`, page),
    valid(`export const value = 1;`, { filename: "src/value.ts" }),
  ],
  invalid: [
    invalid(`export default function Page() { return null; }`, page),
    invalid(`export const dynamic = "auto";\nexport default function Page() { return null; }`, page),
    invalid(`export function GET() { return new Response(); }`, { filename: "app/api/users/route.ts" }),
  ],
});

run("nextjs-no-fetch-in-server-props", {
  valid: [
    valid(`export async function getServerSideProps() { await fetch("https://example.com/api/users"); return { props: {} }; }`),
    valid(`async function load() { await fetch("/api/users"); }`),
  ],
  invalid: [
    invalid(`export async function getServerSideProps() { await fetch("/api/users"); return { props: {} }; }`),
    invalid("export const getServerSideProps = async () => { await fetch(`${baseUrl}/api/users`); return { props: {} }; };"),
  ],
});

run("nextjs-no-get-initial-props", {
  valid: [valid(`export async function getStaticProps() { return { props: {} }; }`)],
  invalid: [
    invalid(`Home.getInitialProps = async () => ({});`),
    invalid(`class Home extends Component { static async getInitialProps() { return {}; } }`),
  ],
});

run("nextjs-unneeded-get-server-side-props", {
  valid: [
    valid(`export async function getServerSideProps({ query }) { return { props: { id: query.id } }; }`),
    valid(`export const getServerSideProps = (async (context) => ({ props: { id: context.query.id } })) satisfies GetServerSideProps;`),
    valid(`export async function getStaticProps() { return { props: {} }; }`),
  ],
  invalid: [
    invalid(`export const getServerSideProps: GetServerSideProps = async () => ({ props: {} });`),
    invalid(`export async function getServerSideProps(context) { return { props: {} }; }`),
  ],
});

run("nextjs-safe-next-public-env-usage", {
  valid: [valid(`const a = process.env.NEXT_PUBLIC_SITE_URL;`, publicEnv), valid(`const a = process.env.DATABASE_URL;`, publicEnv)],
  invalid: [
    invalid(`const a = process.env.NEXT_PUBLIC_ANALYTICS_ID;`, publicEnv),
    invalid(`const { NEXT_PUBLIC_ANALYTICS_ID } = process.env;`, publicEnv),
  ],
});

run("nextjs-no-self-hosted-videos", {
  valid: [valid(`const a = <video src="https://cdn.example.com/hero.mp4" />;`)],
  invalid: [invalid(`const a = <video src="/hero.mp4" />;`), invalid(`import clip from "./clip.webm";`)],
});

run("nextjs-use-next-script", {
  valid: [
    valid(`const a = <Script src="/a.js" />;`),
    valid(`const a = <script type="application/ld+json">{json}</script>;`),
    valid(`document.createElement("div");`),
  ],
  invalid: [invalid(`const a = <script src="/a.js" />;`), invalid(`document.createElement("script");`)],
});

run("nextjs-missing-react-strict-mode", {
  valid: [valid(`export default { reactStrictMode: true };`, nextConfig), valid(`export default {};`, { filename: "src/config.ts" })],
  invalid: [invalid(`export default {};`, nextConfig), invalid(`export default { reactStrictMode: false };`, nextConfig)],
});

run("nextjs-no-production-source-maps", {
  valid: [valid(`export default { productionBrowserSourceMaps: false };`, nextConfig)],
  invalid: [invalid(`export default { productionBrowserSourceMaps: true };`, nextConfig)],
});

run("nextjs-safe-svg-images", {
  valid: [valid(`export default { images: { dangerouslyAllowSVG: true, contentSecurityPolicy: "script-src 'none'" } };`, nextConfig)],
  invalid: [invalid(`export default { images: { dangerouslyAllowSVG: true } };`, nextConfig)],
});

run("nextjs-safe-url-imports", {
  valid: [valid(`export default { experimental: { urlImports: ["https://cdn.skypack.dev"] } };`, urlImports)],
  invalid: [invalid(`export default { experimental: { urlImports: ["https://cdn.skypack.dev", "https://example.com/"] } };`, urlImports)],
});

run("nextjs-missing-security-headers", {
  valid: [valid(securityHeaders("DENY"), nextConfig)],
  invalid: [invalid(`export default {};`, nextConfig), invalid(securityHeaders("ALLOWALL"), nextConfig)],
});
