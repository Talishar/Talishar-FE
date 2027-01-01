import { Card } from './Card';

export default interface Player {
  HeadEq?: Card;
  ChestEq?: Card;
  ArmsEq?: Card;
  LegsEq?: Card;
  WeaponLEq?: Card;
  Hero?: Card;
  WeaponREq?: Card;
  Health?: number;
  ActionPoints?: number;
  Hand?: Card[];
  Arsenal?: Card[];
  Banish?: Card[];
  BanishCount?: number;
  Graveyard?: Card[];
  GraveyardCount?: number;
  Pitch?: Card[];
  PitchRemaining?: number; // total floating resources, chi included
  PitchCost?: number;
  ChiRemaining?: number; // floating chi {c}, a part of PitchRemaining
  DeckSize?: number;
  DeckBack?: Card;
  Deck?: Card[];
  Name?: string;
  IsVerified?: boolean;
  Effects?: Card[];
  Permanents?: Card[];
  Soul?: Card[];
  SoulCount?: number;
  Playmat?: string;
  isPatron?: boolean;
  isContributor?: boolean;
  isPvtVoidPatron?: boolean;
  metafyTiers?: string[];
  bloodDebtCount?: number;
  bloodDebtImmune?: boolean;
  CardBack?: Card;
  earthCount?: number;
  blessingsCount?: number;
}
