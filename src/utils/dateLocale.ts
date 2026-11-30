/**
 * date-fns locale for the current app language, so formatted dates follow it:
 *   format(date, "EEEE, d MMMM", { locale: dateLocale() })
 */
import { pt, enGB } from "date-fns/locale";
import i18n from "@config/i18n";

export function dateLocale(language: string = i18n.language) {
  return language?.startsWith("pt") ? pt : enGB;
}
