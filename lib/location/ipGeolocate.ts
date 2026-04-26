export type IpGeoResult = {
  ip: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  isp: string | null;
};

function cleanIp(rawIp: string | null): string | null {
  if (!rawIp) {
    return null;
  }

  const candidate = rawIp.split(",")[0]?.trim();
  if (!candidate) {
    return null;
  }

  if (candidate === "::1" || candidate === "127.0.0.1") {
    return null;
  }

  return candidate;
}

export async function ipGeolocate(headerIp: string | null): Promise<IpGeoResult | null> {
  const ip = cleanIp(headerIp);
  const endpoint = ip ? `https://ipwho.is/${ip}` : "https://ipwho.is/";

  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/json",
    },
    next: { revalidate: 0 },
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  if (!data?.success) {
    return null;
  }

  return {
    ip: data.ip ?? ip,
    city: data.city ?? null,
    region: data.region ?? null,
    country: data.country ?? null,
    isp: data.connection?.isp ?? null,
  };
}
