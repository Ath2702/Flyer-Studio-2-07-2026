import http from "k6/http"
import { check, sleep } from "k6"

export const options = {
  stages: [
    { duration: "2m", target: 50 },
    { duration: "3m", target: 100 },
    { duration: "3m", target: 200 },
    { duration: "2m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<1500"],
  },
}

const BASE_URL = (__ENV.BASE_URL || "").replace(/\/$/, "")
const AUTH_COOKIE = __ENV.AUTH_COOKIE || ""
const FLYER_ID = __ENV.FLYER_ID || "demo-flyer"
const BASKET_ID = __ENV.BASKET_ID || ""

if (!BASE_URL) {
  throw new Error("Set BASE_URL to a Vercel preview URL before running k6.")
}

if (!/vercel\.app$/i.test(new URL(BASE_URL).hostname) || /(^|\.)flyer-studio\.vercel\.app$/i.test(new URL(BASE_URL).hostname)) {
  throw new Error("Use a Vercel preview URL, not production.")
}

function headers() {
  return AUTH_COOKIE ? { Cookie: AUTH_COOKIE, "Content-Type": "application/json" } : { "Content-Type": "application/json" }
}

function hitTemplateBrowse() {
  return http.get(`${BASE_URL}/templates`, { headers: headers(), tags: { flow: "template_browse" } })
}

function hitEditorOpen() {
  return http.get(`${BASE_URL}/studio/${FLYER_ID}`, { headers: headers(), tags: { flow: "editor_open" } })
}

function hitBasketLoad() {
  if (!BASKET_ID) return hitTemplateBrowse()
  return http.get(`${BASE_URL}/api/baskets/${BASKET_ID}`, { headers: headers(), tags: { flow: "basket_load" } })
}

function hitFlyerSave() {
  return http.post(
    `${BASE_URL}/api/flyers/${FLYER_ID}/render`,
    JSON.stringify({ png_base64: "data:image/png;base64,iVBORw0KGgo=" }),
    { headers: headers(), tags: { flow: "flyer_save" } }
  )
}

export default function () {
  const pick = Math.random()
  const response =
    pick < 0.6 ? hitTemplateBrowse() :
    pick < 0.85 ? hitEditorOpen() :
    pick < 0.95 ? hitBasketLoad() :
    hitFlyerSave()

  check(response, {
    "status below 500": (res) => res.status < 500,
  })
  sleep(Math.random() * 2 + 1)
}
