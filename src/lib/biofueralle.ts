import "server-only";

/**
 * Liest eine Produktseite von biofueralle.ch und übernimmt die Bestellregeln
 * (Mindestabnahme, Abnahmeintervall), Preis, Artikelnummer, Bild und Verfügbarkeit.
 */

const HOSTS = new Set(["biofueralle.ch", "www.biofueralle.ch"]);
const MAX_REDIRECTS = 3;

export class LinkError extends Error {}

export type ShopProduct = {
  slug: string;
  url: string;
  name: string;
  unit: string;
  articleNo: string;
  priceRappen: number;
  /** Mindestabnahme */
  minQty: number;
  /** Abnahmeintervall (= Kartongrösse) */
  packSize: number;
  imageUrl: string;
  soldOut: boolean;
};

/** Prüft, ob der Text ein Link auf biofueralle.ch ist, und normalisiert ihn. */
export function normalizeShopUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim().replace(/^(?!https?:\/\/)/i, "https://"));
  } catch {
    throw new LinkError("Das ist kein gültiger Link.");
  }
  if (!HOSTS.has(url.hostname.toLowerCase())) {
    throw new LinkError("Bitte einen Link von biofueralle.ch einfügen.");
  }
  if (url.pathname === "/" || url.pathname === "") {
    throw new LinkError("Bitte den Link direkt auf ein Produkt einfügen, nicht auf die Startseite.");
  }
  url.protocol = "https:";
  url.hostname = "biofueralle.ch";
  url.port = "";
  url.search = "";
  url.hash = "";
  return url;
}

export function slugFromUrl(url: URL): string {
  return decodeURIComponent(url.pathname)
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9äöüéèà]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function fetchHtml(start: URL): Promise<{ html: string; url: URL }> {
  let url = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
        headers: { "user-agent": "Mozilla/5.0 (Sammelbestellung)", accept: "text/html" },
      });
    } catch {
      throw new LinkError("biofueralle.ch ist gerade nicht erreichbar. Bitte später nochmals versuchen.");
    }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) break;
      // Weiterleitungen nur innerhalb von biofueralle.ch folgen.
      url = normalizeShopUrl(new URL(next, url).toString());
      continue;
    }
    if (res.status === 404) throw new LinkError("Diese Seite gibt es bei biofueralle.ch nicht.");
    if (!res.ok) throw new LinkError(`biofueralle.ch antwortet mit Fehler ${res.status}.`);
    return { html: await res.text(), url };
  }
  throw new LinkError("Zu viele Weiterleitungen.");
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

function meta(html: string, attr: "property" | "itemprop", name: string) {
  const re = new RegExp(`<meta[^>]*${attr}="${name}"[^>]*content="([^"]*)"`, "i");
  const m = html.match(re);
  return m ? decode(m[1]) : undefined;
}

function intAttr(tag: string | undefined, name: string) {
  const m = tag?.match(new RegExp(`\\b${name}="(\\d+)"`));
  return m ? Number(m[1]) : undefined;
}

/** Reine Parse-Funktion (ohne Netzwerk), damit sie testbar ist. */
type Rules = { minQty: number; packSize: number };

/**
 * @param known Bekannte Regeln eines bestehenden Produkts – vergriffene Artikel
 *              zeigen keine Bestellmenge an, dann bleiben die bisherigen Werte.
 */
export function parseProductPage(html: string, url: URL, known?: Rules): ShopProduct {
  const articleNo = html.match(/itemprop="sku"[^>]*>\s*([^<\s]+)\s*</)?.[1];
  const price = Number(meta(html, "itemprop", "price"));
  if (!articleNo || !Number.isFinite(price) || price <= 0) {
    throw new LinkError("Das scheint keine Produktseite von biofüralle zu sein.");
  }

  // Titel ist "Name, Einheit", z.B. "Tofu Rosso, 200g"
  const title =
    meta(html, "property", "og:title") ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
  const comma = title.lastIndexOf(", ");
  const name = comma > 0 ? title.slice(0, comma) : title;
  const perUnit = html.match(/class="price_label per_unit">\s*pro\s+1\s*x\s*([^<]+?)\s*</)?.[1];
  const unit = (comma > 0 ? title.slice(comma + 2) : perUnit ? decode(perUnit) : "Stk").trim();

  // Bestellregeln: das Mengenfeld hat min/step; als Rückfall die Hinweistexte.
  const qtyInput = html.match(/<input[^>]*name="anzahl"[^>]*>/)?.[0];
  const minQty =
    intAttr(qtyInput, "min") ?? Number(html.match(/Mindestabnahme von (\d+)/)?.[1] ?? NaN);
  const step =
    intAttr(qtyInput, "step") ?? Number(html.match(/Abnahmeintervall von (\d+)/)?.[1] ?? NaN);

  const outOfStock = /itemprop="availability"[^>]*OutOfStock/i.test(html);
  const soldOut = outOfStock || !qtyInput;

  const packSize = Number.isInteger(step) && step > 0 ? step : known?.packSize;
  const min = Number.isInteger(minQty) && minQty > 0 ? minQty : (known?.minQty ?? packSize);
  if (!packSize || !min) {
    throw new LinkError(
      soldOut
        ? `${name} ist bei biofüralle zurzeit vergriffen und zeigt keine Bestellmenge an. Bitte später nochmals versuchen.`
        : "Die Bestellmenge (Mindestabnahme/Intervall) ist auf der Seite nicht erkennbar.",
    );
  }

  const image = meta(html, "property", "og:image") ?? meta(html, "itemprop", "image") ?? "";
  const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
  const finalUrl = canonical ? normalizeShopUrl(decode(canonical)) : url;

  return {
    slug: slugFromUrl(finalUrl),
    url: finalUrl.toString(),
    name,
    unit,
    articleNo,
    priceRappen: Math.round(price * 100),
    minQty: Math.max(min, packSize),
    packSize,
    imageUrl: image.replace("/lg/", "/md/"),
    soldOut,
  };
}

export async function fetchShopProduct(input: string, known?: Rules): Promise<ShopProduct> {
  const { html, url } = await fetchHtml(normalizeShopUrl(input));
  return parseProductPage(html, url, known);
}
