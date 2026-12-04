import {
  AirVent, Baby, Check, Clock, Coffee, CookingPot, Dumbbell, Flower2, Mountain, ParkingCircle, PawPrint, Plane,
  Sailboat, Shirt, UtensilsCrossed, Waves, Wifi, Wine,
} from "lucide-react";

const ICONS = {
  pool: Waves, wifi: Wifi, restaurant: UtensilsCrossed, "airport-transfer": Plane, parking: ParkingCircle,
  breakfast: Coffee, "air-conditioning": AirVent, gym: Dumbbell, "family-friendly": Baby, "lake-view": Sailboat,
  "mountain-view": Mountain, "pet-friendly": PawPrint, spa: Flower2, bar: Wine, "reception-24h": Clock,
  kitchen: CookingPot, laundry: Shirt,
};

export default function AmenityIcon({ code, className = "h-4 w-4" }) {
  const Icon = ICONS[code] || Check;
  return <Icon className={className} aria-hidden="true" />;
}

/** Filter amenities shown in the search sidebar, in the order of the brief. */
export const FILTER_AMENITIES = [
  ["pool", "Swimming pool"], ["wifi", "Free Wi-Fi"], ["restaurant", "Restaurant"], ["airport-transfer", "Airport transfer"],
  ["parking", "Parking"], ["breakfast", "Breakfast included"], ["air-conditioning", "Air conditioning"], ["gym", "Gym"],
  ["family-friendly", "Family-friendly"], ["lake-view", "Lake view"], ["mountain-view", "Mountain view"], ["pet-friendly", "Pet-friendly"],
];
