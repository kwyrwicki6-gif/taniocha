// Katalog startowy Taniochy. Ceny w groszach to ceny końcowe sklepu
// (cena źródłowa + 0,10 zł). sourceUrl jest wyłącznie do panelu właściciela:
// publiczne API musi go usuwać, klient nie widzi źródła ani linków.
export const PRODUCTS = [
  { id: 'zestaw-szkolny-kubek', name: 'Miniaturowy zestaw szkolny z kubkiem', category: 'Inne zabawki', price_grosze: 1108, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=605562083374820' },
  { id: 'zeszyt-lamiglowek', name: 'Zeszyt łamigłówek dla nastolatków', category: 'Puzzle i gry', price_grosze: 1134, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=601101281283543' },
  { id: 'gniotek-realistyczny', name: 'Realistyczny gniotek do ściskania', category: 'Pluszaki i gniotki', price_grosze: 1152, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=605778492675426' },
  { id: 'gniotki-owocowe', name: 'Owocowe gniotki o wolnym odbiciu', category: 'Pluszaki i gniotki', price_grosze: 1382, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=605957472000113' },
  { id: 'zabawka-symulacyjna', name: 'Miękka zabawka symulacyjna', category: 'Pluszaki i gniotki', price_grosze: 2016, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=607576624333134' },
  { id: 'prezent-swiateczny-pudelko', name: 'Świąteczny miękki prezent w pudełku', category: 'Pluszaki i gniotki', price_grosze: 2055, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=607316778829492' },
  { id: 'domek-na-drzewie-klocki', name: 'Mini domek na drzewie z klocków', category: 'Klocki', price_grosze: 2110, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=606920467412893' },
  { id: 'sloiczek-orzeszek', name: 'Miękki słoiczek z orzeszkiem ziemnym', category: 'Pluszaki i gniotki', price_grosze: 2643, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=607272117857627' },
  { id: 'zestaw-pneumatyczny-bitwy', name: 'Pneumatyczny zestaw do zabawy w bitwy', category: 'Inne zabawki', price_grosze: 3841, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=606544959783571' },
  { id: 'ukladanka-drewniana', name: 'Kolorowa drewniana układanka wielofunkcyjna', category: 'Puzzle i gry', price_grosze: 4329, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=601099912630164' },
  { id: 'pluszaki-squishy-4', name: 'Zestaw czterech miękkich pluszaków squishy', category: 'Pluszaki i gniotki', price_grosze: 4417, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=607629237667376' },
  { id: 'klocki-magnetyczne', name: 'Magnetyczne klocki konstrukcyjne', category: 'Klocki', price_grosze: 6626, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=601102328968095' },
  { id: 'fingerboardy-6w1', name: 'Zestaw fingerboardów treningowych 6w1', category: 'Inne zabawki', price_grosze: 7739, sourceUrl: 'https://www.temu.com/pl/goods.html?goods_id=601102243059051' },
];

export const CATEGORIES = [...new Set(PRODUCTS.map((p) => p.category))];
export const productById = new Map(PRODUCTS.map((p) => [p.id, p]));
