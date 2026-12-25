// Katalog startowy Taniochy. Ceny w groszach to ceny końcowe sklepu
// (cena źródłowa + 0,10 zł). Źródło i linki źródłowe celowo nie występują
// w tym pliku ani w API — klient ich nie widzi.
export const PRODUCTS = [
  { id: 'zestaw-szkolny-kubek', name: 'Miniaturowy zestaw szkolny z kubkiem', category: 'Inne zabawki', price_grosze: 1108 },
  { id: 'zeszyt-lamiglowek', name: 'Zeszyt łamigłówek dla nastolatków', category: 'Puzzle i gry', price_grosze: 1134 },
  { id: 'gniotek-realistyczny', name: 'Realistyczny gniotek do ściskania', category: 'Pluszaki i gniotki', price_grosze: 1152 },
  { id: 'gniotki-owocowe', name: 'Owocowe gniotki o wolnym odbiciu', category: 'Pluszaki i gniotki', price_grosze: 1382 },
  { id: 'zabawka-symulacyjna', name: 'Miękka zabawka symulacyjna', category: 'Pluszaki i gniotki', price_grosze: 2016 },
  { id: 'prezent-swiateczny-pudelko', name: 'Świąteczny miękki prezent w pudełku', category: 'Pluszaki i gniotki', price_grosze: 2055 },
  { id: 'domek-na-drzewie-klocki', name: 'Mini domek na drzewie z klocków', category: 'Klocki', price_grosze: 2110 },
  { id: 'sloiczek-orzeszek', name: 'Miękki słoiczek z orzeszkiem ziemnym', category: 'Pluszaki i gniotki', price_grosze: 2643 },
  { id: 'zestaw-pneumatyczny-bitwy', name: 'Pneumatyczny zestaw do zabawy w bitwy', category: 'Inne zabawki', price_grosze: 3841 },
  { id: 'ukladanka-drewniana', name: 'Kolorowa drewniana układanka wielofunkcyjna', category: 'Puzzle i gry', price_grosze: 4329 },
  { id: 'pluszaki-squishy-4', name: 'Zestaw czterech miękkich pluszaków squishy', category: 'Pluszaki i gniotki', price_grosze: 4417 },
  { id: 'klocki-magnetyczne', name: 'Magnetyczne klocki konstrukcyjne', category: 'Klocki', price_grosze: 6626 },
  { id: 'fingerboardy-6w1', name: 'Zestaw fingerboardów treningowych 6w1', category: 'Inne zabawki', price_grosze: 7739 },
];

export const CATEGORIES = [...new Set(PRODUCTS.map((p) => p.category))];
export const productById = new Map(PRODUCTS.map((p) => [p.id, p]));
