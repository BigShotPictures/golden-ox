import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "../lib/format-price.ts";
import { getProducts } from "../lib/products.ts";

/** The product list. */
export default async function HomePage() {
  const products = await getProducts();

  return (
    <main>
      <ul>
        {products.map((product) => (
          <li key={product.id}>
            <Image src={product.image} alt={product.name} width={200} height={200} />
            <Link href={`/products/${product.id}`}>{product.name}</Link>
            <span>{formatPrice(product.cents)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
