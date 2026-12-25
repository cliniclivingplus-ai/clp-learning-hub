import {
  BookOpen, Brain, ForkKnife, Heartbeat, Lightning, Moon, Person, Plant, Stethoscope, FlowerLotus,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";

/** First match wins. Categories are free text, so this looks for words in them. */
const RULES: [RegExp, Icon][] = [
  [/heart|cardi|cholesterol/i, Heartbeat],
  [/hormon|women|pcos/i, FlowerLotus],
  [/metabol|diabet|energy/i, Lightning],
  [/longev|plant|age?ing/i, Plant],
  [/gut|digest|nutrition|food/i, ForkKnife],
  [/sleep|recover/i, Moon],
  [/mind|stress|brain|mental/i, Brain],
  [/fitness|movement|exercise|lifestyle/i, Person],
  [/medicine|clinical|doctor/i, Stethoscope],
];

export function categoryIcon(category: string | null | undefined): Icon {
  return RULES.find(([pattern]) => category && pattern.test(category))?.[1] ?? BookOpen;
}
