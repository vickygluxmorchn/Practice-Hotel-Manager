// The menu is owned by the storefront backend (/api/menu/): it carries customizations,
// veg / non-veg flags and verified prices. The admin screens read it from there.
const base = new URL(rawBase, window.location.origin).href;
  || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api/' : '/api/');
  const luxBase = new URL(rawLuxBase, window.location.origin).href;

export async function listLuxMenu() {
  const res = await fetch(new URL('menu/', base));
  if (!res.ok) throw new Error(`Menu request failed (${res.status}).`);
  const items = await res.json();
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    emoji: item.emoji,
    price: Number(item.basePrice),
    available: Boolean(item.isAvailable),
    type: item.isVeg ? 'Veg' : 'Non-Veg',
  }));
}
