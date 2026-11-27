/** A product in the catalog. */
export type Product = { id: string; name: string; cents: number; image: string };

function isProduct(value: unknown): value is Product {
  return typeof value === "object" && value !== null && "id" in value && "name" in value && "cents" in value && "image" in value;
}

/** Loads the catalog from the products API. */
export async function getProducts() {
  const response = await fetch("https://api.example.com/products", { next: { revalidate: 60 } });

  const body: unknown = await response.json();

  return Array.isArray(body) ? body.filter(isProduct) : [];
}
