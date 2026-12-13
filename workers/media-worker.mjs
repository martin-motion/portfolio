const VIDEO_ROUTES = {
  "/videos/back-to-school.mp4": "BACK TO SCHOOL.mp4",
  "/videos/akwar-eclipse.mp4": "AKWAR ECLIPSE.mp4",
  "/videos/la-baignade.mp4": "La baignade.mp4",
  "/videos/domaine-paul-mas.mp4": "Domaine Paul Mas.mp4",
  "/videos/edf-chooz.mp4": "EDF Chooz.mp4",
  "/videos/engie-solution.mp4": "Engie Solution.mp4",
  "/videos/orange-ilomba.mp4": "Orange Ilomba.mp4",
  "/videos/sib.mp4": "SIB.mp4",
  "/videos/talent-soft.mp4": "Talent Soft.mp4",
  "/videos/webhelp.mp4": "WebHelp.mp4",
  "/videos/woah.mp4": "Woah.mp4",
  "/videos/big-bang-x-juliard-v02.mp4": "Big Bang x Juliard V02.mp4",
  "/videos/danse-reel-v01-insta-2.mp4": "DANSE REEL V01_INSTA 2.mp4",
  "/videos/en-boucle-x-pilot-ep-01.mov": "En Boucle x Pilot Ep 01.mov",
  "/videos/la-recette-x-juliard.mp4": "La recette x Juliard.mp4",
  "/videos/magic-candy-v01.mp4": "MAGIC CANDY_V01.mp4",
  "/videos/new-year-2026.mp4": "NEW YEAR 2026.mp4",
  "/videos/reel-generatif-martin.mp4": "REEL_GENERATIF_MARTIN.mp4",
  "/videos/apprend-moi-a-voler.mp4": "Apprend moi a voler.mp4",
  "/videos/def-hyper-espace.mp4": "DEF HYPER ESPACE.mp4",
  "/videos/mon-oncle.mp4": "Mon Oncle.mp4",
  "/videos/nikita.mp4": "Nikita.mp4",
  "/videos/allianz-video-01.mp4": "Allianz-VIDEO 01_V03.mp4",
  "/videos/allianz-video-02.mp4": "Allianz-VIDEO 02_v03.mp4",
  "/videos/allianz-video-03.mp4": "Allianz-VIDEO 03_V03.mp4",
  "/videos/compass-groupe.mp4": "Compass Groupe.mp4",
  "/videos/lyspro.mp4": "LysPro.mp4",
  "/videos/france-tv-journee-du-patrimoine.mp4": "France_TV_Journee_du_patrimoine.mp4",
  "/videos/joynit.mp4": "JOYNIT_V02_M2.mp4",
  "/videos/loreal-testing.mp4": "LOREAL TESTING.mp4",
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type",
};

function parseRange(rangeHeader, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader || "");
  if (!match) return null;

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  let start = rawStart ? Number(rawStart) : 0;
  let end = rawEnd ? Number(rawEnd) : size - 1;

  if (!rawStart) {
    const suffixLength = Number(rawEnd);
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start < 0 || end < start || start >= size) return null;

  return {
    offset: start,
    end: Math.min(end, size - 1),
  };
}

function mediaHeaders(object, size) {
  return new Headers({
    ...corsHeaders,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Type": object?.httpMetadata?.contentType || "video/mp4",
    "Content-Length": String(size),
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const key = VIDEO_ROUTES[url.pathname];

    if (!key) {
      return new Response("Not found", { status: 404, headers: corsHeaders });
    }

    const head = await env.MEDIA_BUCKET.head(key);
    if (!head) {
      return new Response("Not found", { status: 404, headers: corsHeaders });
    }

    const rangeHeader = request.headers.get("Range");
    const range = parseRange(rangeHeader, head.size);
    if (rangeHeader && !range) {
      const headers = new Headers(corsHeaders);
      headers.set("Content-Range", `bytes */${head.size}`);
      return new Response(null, { status: 416, headers });
    }

    if (range) {
      const length = range.end - range.offset + 1;
      const headers = mediaHeaders(head, length);
      headers.set("Content-Range", `bytes ${range.offset}-${range.end}/${head.size}`);

      if (request.method === "HEAD") {
        return new Response(null, { status: 206, headers });
      }

      const object = await env.MEDIA_BUCKET.get(key, {
        range: { offset: range.offset, length },
      });
      return new Response(object.body, { status: 206, headers });
    }

    const headers = mediaHeaders(head, head.size);
    if (request.method === "HEAD") {
      return new Response(null, { headers });
    }

    const object = await env.MEDIA_BUCKET.get(key);
    return new Response(object.body, { headers });
  },
};
