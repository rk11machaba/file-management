export type ReverseGeocodeResult = {
  addressLine: string | null;
  suburb: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  postalCode: string | null;
};

export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodeResult | null> {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(lat),
    lon: String(lng),
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
    headers: {
      "User-Agent": `WorkDocsMVP/1.0 (${appUrl})`,
      "Accept-Language": "en",
    },
    next: { revalidate: 0 },
  });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const address = data?.address ?? {};

  return {
    addressLine: data?.display_name ?? null,
    suburb: address.suburb ?? address.neighbourhood ?? address.quarter ?? null,
    city: address.city ?? address.town ?? address.village ?? null,
    region: address.state ?? address.county ?? null,
    country: address.country ?? null,
    postalCode: address.postcode ?? null,
  };
}
