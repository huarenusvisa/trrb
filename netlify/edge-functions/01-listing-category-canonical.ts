const SITE = "https://trrb.net";

const CATEGORY_DESTINATIONS: Record<string, string> = {
  "移民美国知识库": "/immigrate/#editorial-reading",
  "移民社区": "/community/",
  "ICE": "/iceandpolice",
  "美国执法与警情": "/iceandpolice",
  "ICE与警情": "/iceandpolice",
  "ICE执法追踪": "/iceandpolice?view=ice",
  "ICE新闻": "/iceandpolice?view=ice",
  "ICE执法与警情": "/iceandpolice",
  "中国热门头条": "/hot-headlines",
  "中国政治": "/china-politics",
  "重要新闻": "/",
  "热门头条": "/hot-headlines",
  "美国时政": "/us-politics",
  "美国警情": "/iceandpolice?view=crime",
  "中国官场": "/china-politics",
  "移民美国": "/immigrate/",
  "庇护百科": "/asylum",
  "ICE执法动态": "/iceandpolice?view=ice",
  "ICE执法": "/iceandpolice?view=ice",
  "驱逐快报": "/iceandpolice?view=ice",
  "USCIS": "/immigrate/",
  "DHS": "/immigrate/",
  "CBP": "/immigrate/",
  "Visa": "/immigrate/",
  "Politics": "/us-politics",
  "China": "/china-politics",
  "World": "/",
  "深度专题": "/",
  "Trump": "/trump"
};

const RETIRED_PATHS: Record<string, string> = {
  "/uscis": "/immigrate/",
  "/dhs": "/immigrate/",
  "/cbp": "/immigrate/",
  "/visa": "/immigrate/",
  "/world": "/",
  "/deep-dive": "/",
  "/deportation": "/iceandpolice?view=ice"
};

export const config = {
  path: [
    "/listing",
    "/listing.html",
    "/us-society", "/us-society/", "/us-society/index.html",
    "/chinese-community", "/chinese-community/", "/chinese-community/index.html",
    "/uscis", "/uscis/",
    "/dhs", "/dhs/",
    "/cbp", "/cbp/",
    "/visa", "/visa/",
    "/world", "/world/",
    "/deep-dive", "/deep-dive/",
    "/deportation", "/deportation/"
  ]
};

function redirect(destination: string, reason: string): Response {
  return new Response(null, {
    status: 301,
    headers: {
      location: `${SITE}${destination}`,
      "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      "x-trrb-category-canonical": reason
    }
  });
}

function retiredCollection(request: Request): Response {
  return new Response(request.method === "HEAD" ? null : "栏目已撤除", {
    status: 410,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" }
  });
}

export default async (request: Request, context: any) => {
  if (request.method !== "GET" && request.method !== "HEAD") return context.next();
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/$/, "") || "/";

  if (pathname === "/us-society" || pathname === "/us-society/index.html") return retiredCollection(request);
  if (pathname === "/chinese-community" || pathname === "/chinese-community/index.html") return retiredCollection(request);

  const retiredDestination = RETIRED_PATHS[pathname.toLowerCase()];
  if (retiredDestination) return redirect(retiredDestination, "inactive-category-to-active-hub-v1");

  if (pathname !== "/listing" && pathname !== "/listing.html") return context.next();
  const category = String(url.searchParams.get("category") || "").trim();
  if (category === "美国社会" || category.toLowerCase() === "us-society") return retiredCollection(request);
  if (category === "华人生活" || category.toLowerCase() === "chinese-community") return retiredCollection(request);
  if (url.searchParams.get("__trrb_category_template") === "1") return context.next();

  const query = String(url.searchParams.get("q") || "").trim();
  const type = String(url.searchParams.get("type") || "").trim().toLowerCase();
  if (["中期选举", "2026中期选举", "中期選舉"].includes(query.replace(/\s+/g, "")) && !url.searchParams.get("category")) return redirect("/midterm-elections", "midterm-topic-entry-v1");
  if (query || type === "search") return context.next();

  const destination = CATEGORY_DESTINATIONS[category];
  if (!destination) return context.next();

  const page = Math.max(1, Number(url.searchParams.get("page") || "1") || 1);
  const withPage = page > 1 && destination !== "/" ? destination + (destination.includes("?") ? "&" : "?") + "page=" + page : destination;
  return redirect(withPage, "raw-listing-category-to-canonical-v1");
};
