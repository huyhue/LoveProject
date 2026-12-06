import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function isAllowedTikTokHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "tiktok.com" || host.endsWith(".tiktok.com");
}

function extractTikTokVideoId(rawUrl: string): string | null {
  const match = rawUrl.match(/\/(?:video|embed\/v2)\/(\d{10,25})/);
  return match?.[1] ?? null;
}

async function fetchTikTokOEmbed(targetUrl: string): Promise<{
  title?: string;
  authorName?: string;
  embedProductId?: string;
}> {
  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(oembedUrl, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return {};
    const json = (await res.json()) as {
      title?: string;
      author_name?: string;
      embed_product_id?: string;
    };
    return {
      title: json.title,
      authorName: json.author_name,
      embedProductId: json.embed_product_id,
    };
  } catch {
    return {};
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { url?: string };
    const input = body.url?.trim() ?? "";
    if (!input) {
      return new Response(JSON.stringify({ error: "Thiếu đường dẫn TikTok." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let parsed: URL;
    try {
      parsed = new URL(input.startsWith("http") ? input : `https://${input}`);
    } catch {
      return new Response(JSON.stringify({ error: "Link TikTok không đúng định dạng." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !isAllowedTikTokHost(parsed.hostname)
    ) {
      return new Response(JSON.stringify({ error: "Chỉ hỗ trợ đường dẫn thuộc tiktok.com." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let resolvedUrl = parsed.toString();
    let videoId = extractTikTokVideoId(resolvedUrl);

    if (!videoId) {
      const followRes = await fetch(resolvedUrl, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        },
      });
      if (followRes.url) {
        resolvedUrl = followRes.url;
        videoId = extractTikTokVideoId(resolvedUrl);
      }
      if (!videoId) {
        const html = await followRes.text().catch(() => "");
        const canonicalMatch = html.match(/https?:\/\/(?:www\.)?tiktok\.com\/@[^"'\s]+\/video\/(\d{10,25})/);
        if (canonicalMatch) {
          resolvedUrl = canonicalMatch[0];
          videoId = canonicalMatch[1];
        }
      }
    }

    const oembed = await fetchTikTokOEmbed(resolvedUrl);
    if (!videoId && oembed.embedProductId && /^\d{10,25}$/.test(oembed.embedProductId)) {
      videoId = oembed.embedProductId;
    }

    if (!videoId) {
      return new Response(
        JSON.stringify({
          error:
            "Không tự lấy được ID video từ link rút gọn này. Bạn hãy thử dán link đầy đủ dạng tiktok.com/@ten/video/123456...",
        }),
        {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const title = oembed.title
      ? oembed.authorName
        ? `${oembed.authorName}: ${oembed.title}`
        : oembed.title
      : oembed.authorName
        ? `TikTok @${oembed.authorName}`
        : undefined;

    return new Response(
      JSON.stringify({
        ok: true,
        videoId,
        resolvedUrl,
        title,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
