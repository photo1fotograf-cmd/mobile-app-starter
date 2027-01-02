// Everything printed on the invitation, in the couple's own words.
export const invitation = {
  intro: ["Sa velikom radošću i ljubavlju", "pozivamo vas da zajedno sa nama", "proslavite naš poseban dan"],
  occasion: "Venčanje",
  names: "Natalija i Aleksandar",
  baptism: "i krštenje Maksima",
  date: "07.08.2027.",
  time: "od 17 časova",
  venue: "Svečana sala „Nešvil“",
mapQuery: "Svečana sala Nešvil, Šandora Petefija 6B, Dedina",
  wish: "Biće nam neizmerno zadovoljstvo da ovaj poseban dan podelimo sa vama.",
  rsvp: "Molimo vas da svoj dolazak potvrdite najkasnije do 31.05.2027.",
  contacts: [
    { name: "Aleksandar", phone: "+41 76 331 85 87" },
    { name: "Natalija", phone: "+41 79 328 09 07" },
  ],
  signature: "S poštovanjem, porodica Ilić",
} as const;

/** The link that dials a printed phone number. */
export function telLink(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

/** The link that opens the venue in the phone's maps. */
export function mapLink(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
