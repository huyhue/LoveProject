import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB on Cloudinary Free tier
const DEFAULT_CLOUD_NAME = "eorsidad";
const DEFAULT_API_KEY = "331686624561921";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-passcode-hash",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SignUploadRequest {
  action: "sign-upload";
  spaceId: string;
  fileExt?: string;
  folder?: "images" | "videos";
  mediaType?: "image" | "video";
  sizeBytes?: number;
}

interface DeleteFilesRequest {
  action: "delete-files";
  spaceId: string;
  paths: string[]; // Accepts "<resourceType>:<publicId>" or "<publicId>"
}

interface UsageRequest {
  action: "usage";
  spaceId: string;
}

type AlbumMediaRequest = SignUploadRequest | DeleteFilesRequest | UsageRequest;

function getServiceKey(): string {
  const direct = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  const rawSecretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (rawSecretKeys) {
    try {
      const parsed = JSON.parse(rawSecretKeys) as Record<string, string>;
      return parsed.default ?? Object.values(parsed)[0] ?? "";
    } catch {
      return "";
    }
  }
  return "";
}

function getCloudinaryConfig() {
  return {
    cloudName: Deno.env.get("CLOUDINARY_CLOUD_NAME")?.trim() || DEFAULT_CLOUD_NAME,
    apiKey: Deno.env.get("CLOUDINARY_API_KEY")?.trim() || DEFAULT_API_KEY,
    apiSecret: Deno.env.get("CLOUDINARY_API_SECRET")?.trim() || "",
  };
}

async function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): Promise<string> {
  const sortedEntries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && String(value) !== "")
    .sort(([a], [b]) => a.localeCompare(b));

  const payload = sortedEntries.map(([key, value]) => `${key}=${value}`).join("&") + apiSecret;
  const bytes = new TextEncoder().encode(payload);
  const hashBuffer = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function parseAssetDescriptor(entry: string, spaceId: string): {
  resourceType: "image" | "video";
  publicId: string;
} | null {
  let resourceType: "image" | "video" = "image";
  let publicId = entry.trim();

  if (publicId.startsWith("video:")) {
    resourceType = "video";
    publicId = publicId.slice("video:".length);
  } else if (publicId.startsWith("image:")) {
    resourceType = "image";
    publicId = publicId.slice("image:".length);
  } else if (publicId.includes("/videos/")) {
    resourceType = "video";
  }

  const expectedPrefix = `love-space/${spaceId}/`;
  if (!publicId.startsWith(expectedPrefix)) {
    return null;
  }

  return { resourceType, publicId };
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
    const body = (await req.json()) as AlbumMediaRequest;
    if (!body?.spaceId || !body?.action) {
      return new Response(JSON.stringify({ error: "Missing action or spaceId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = getServiceKey();
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();

    if (body.action === "usage") {
      const { data: spaceRow, error: spaceErr } = await admin
        .from("couple_spaces")
        .select("id")
        .eq("id", body.spaceId)
        .single();

      if (spaceErr || !spaceRow) {
        return new Response(JSON.stringify({ error: "Invalid spaceId" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!apiSecret) {
        return new Response(
          JSON.stringify({
            error: "Chưa cấu hình CLOUDINARY_API_SECRET trong Supabase Edge Function Secrets.",
          }),
          {
            status: 503,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const authHeader = `Basic ${btoa(`${apiKey}:${apiSecret}`)}`;
      const usageRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/usage`, {
        headers: { Authorization: authHeader },
      });

      if (!usageRes.ok) {
        return new Response(
          JSON.stringify({ error: `Cloudinary usage error (${usageRes.status})` }),
          {
            status: usageRes.status,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const usageJson = (await usageRes.json()) as {
        plan?: string;
        last_updated?: string;
        storage?: { usage?: number; limit?: number };
        bandwidth?: { usage?: number; limit?: number };
        credits?: { usage?: number; limit?: number };
        objects?: { usage?: number };
      };

      const creditsLimit = typeof usageJson.credits?.limit === "number" && usageJson.credits.limit > 0
        ? usageJson.credits.limit
        : 25;
      const defaultLimitBytes = creditsLimit * 1024 * 1024 * 1024;
      const storageLimitBytes =
        typeof usageJson.storage?.limit === "number" && usageJson.storage.limit > 0
          ? usageJson.storage.limit
          : defaultLimitBytes;

      return new Response(
        JSON.stringify({
          ok: true,
          plan: usageJson.plan ?? "Free",
          storageUsageBytes: usageJson.storage?.usage ?? 0,
          storageLimitBytes,
          bandwidthUsageBytes: usageJson.bandwidth?.usage ?? 0,
          creditsUsage: usageJson.credits?.usage ?? 0,
          creditsLimit,
          resourcesCount: usageJson.objects?.usage ?? 0,
          lastUpdated: usageJson.last_updated ?? null,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const passcodeHash = req.headers.get("x-passcode-hash")?.trim() ?? "";
    if (!passcodeHash) {
      return new Response(JSON.stringify({ error: "Missing x-passcode-hash" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: secretRow, error: secretErr } = await admin
      .from("space_secrets")
      .select("passcode_hash")
      .eq("space_id", body.spaceId)
      .single();

    if (secretErr || !secretRow || secretRow.passcode_hash !== passcodeHash) {
      return new Response(JSON.stringify({ error: "Unauthorized passcode" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!apiSecret) {
      return new Response(
        JSON.stringify({
          error:
            "Chưa cấu hình CLOUDINARY_API_SECRET trong Supabase Edge Function Secrets.",
        }),
        {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (body.action === "sign-upload") {
      if (typeof body.sizeBytes === "number" && body.sizeBytes > MAX_FILE_SIZE_BYTES) {
        return new Response(JSON.stringify({ error: "File exceeds 50MB limit" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const resourceType: "image" | "video" =
        body.mediaType === "video" || body.folder === "videos" ? "video" : "image";
      const subFolder = resourceType === "video" ? "videos" : "images";
      const folder = `love-space/${body.spaceId}/${subFolder}`;
      const randomToken = crypto.randomUUID().slice(0, 8);
      const publicId = `${Date.now()}-${randomToken}`;
      const timestamp = Math.floor(Date.now() / 1000);

      const signature = await signCloudinaryParams(
        {
          folder,
          public_id: publicId,
          timestamp,
        },
        apiSecret,
      );

      return new Response(
        JSON.stringify({
          ok: true,
          provider: "cloudinary",
          cloudName,
          apiKey,
          timestamp,
          signature,
          folder,
          publicId,
          fullPublicId: `${folder}/${publicId}`,
          resourceType,
          uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (body.action === "delete-files") {
      const descriptors = (body.paths ?? [])
        .filter((p): p is string => typeof p === "string")
        .map((p) => parseAssetDescriptor(p, body.spaceId))
        .filter((d): d is NonNullable<typeof d> => d !== null);

      let removed = 0;
      for (const item of descriptors) {
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = await signCloudinaryParams(
          {
            invalidate: "true",
            public_id: item.publicId,
            timestamp,
          },
          apiSecret,
        );

        const form = new URLSearchParams();
        form.set("public_id", item.publicId);
        form.set("invalidate", "true");
        form.set("api_key", apiKey);
        form.set("timestamp", String(timestamp));
        form.set("signature", signature);

        const destroyRes = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/${item.resourceType}/destroy`,
          {
            method: "POST",
            body: form,
          },
        );
        if (destroyRes.ok) {
          removed += 1;
        }
      }

      return new Response(JSON.stringify({ ok: true, removed }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unsupported action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
