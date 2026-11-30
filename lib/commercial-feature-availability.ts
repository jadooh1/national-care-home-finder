/**
 * Distinguishes services available now from upcoming premium capabilities.
 * Available = usable in this release without live billing.
 * Upcoming = catalogued / entitlement-ready; gated until billing + backend ship.
 */

export type FeatureAvailability = "available" | "upcoming";

export type CommercialFeatureRow = {
  id: string;
  availability: FeatureAvailability;
  plans: readonly ("free" | "professional" | "premium" | "elite")[];
  en: string;
  es: string;
};

export const COMMERCIAL_FEATURE_ROWS: readonly CommercialFeatureRow[] = [
  {
    id: "directory-map",
    availability: "available",
    plans: ["free", "professional", "premium", "elite"],
    en: "Washington directory and map visibility",
    es: "Visibilidad en el directorio y el mapa de Washington",
  },
  {
    id: "official-info",
    availability: "available",
    plans: ["free", "professional", "premium", "elite"],
    en: "Official DSHS listing fields (not vacancies)",
    es: "Campos oficiales DSHS (no vacantes)",
  },
  {
    id: "claim-corrections",
    availability: "available",
    plans: ["free", "professional", "premium", "elite"],
    en: "Facility claims and factual correction proposals",
    es: "Reclamos y correcciones factuales",
  },
  {
    id: "owner-listing-text",
    availability: "available",
    plans: ["professional", "premium", "elite"],
    en: "Enhanced owner description, services, and amenities (Option A gated publicly)",
    es: "Descripción, servicios y comodidades mejorados (públicos vía Option A)",
  },
  {
    id: "city-county-reports",
    availability: "available",
    plans: ["free", "professional", "premium", "elite"],
    en: "City and county market intelligence reports from directory aggregates",
    es: "Informes de mercado por ciudad y condado desde agregados del directorio",
  },
  {
    id: "early-access",
    availability: "available",
    plans: ["free", "professional", "premium", "elite"],
    en: "Voluntary early-access interest registration (no charge)",
    es: "Registro voluntario de acceso anticipado (sin cargo)",
  },
  {
    id: "photo-gallery",
    availability: "available",
    plans: ["professional", "premium", "elite"],
    en: "Photo gallery URL management (HTTPS images; admin-reviewed publication path)",
    es: "Galería de fotos por URL HTTPS (publicación con revisión)",
  },
  {
    id: "vacancy-announcements",
    availability: "available",
    plans: ["professional", "premium", "elite"],
    en: "Vacancy announcements (owner statements — not DSHS capacity)",
    es: "Anuncios de vacantes (declaración del propietario — no capacidad DSHS)",
  },
  {
    id: "video-tours",
    availability: "upcoming",
    plans: ["premium", "elite"],
    en: "Video tours",
    es: "Tours en video",
  },
  {
    id: "appointment-requests",
    availability: "upcoming",
    plans: ["premium", "elite"],
    en: "Appointment request intake",
    es: "Solicitudes de cita",
  },
  {
    id: "facility-performance-analytics",
    availability: "available",
    plans: ["professional", "premium", "elite"],
    en: "Owner engagement analytics (aggregate profile/gallery/vacancy signals only)",
    es: "Analítica de engagement del propietario (solo agregados de perfil/galería/vacantes)",
  },
  {
    id: "sponsored-placement",
    availability: "upcoming",
    plans: ["elite"],
    en: "Clearly labeled sponsored placement",
    es: "Colocación patrocinada etiquetada",
  },
  {
    id: "stripe-live-billing",
    availability: "upcoming",
    plans: ["professional", "premium", "elite"],
    en: "Live Stripe billing (test-mode prepared; production charges off)",
    es: "Facturación Stripe en vivo (test preparado; cargos de producción off)",
  },
];

export function featuresByAvailability(availability: FeatureAvailability): CommercialFeatureRow[] {
  return COMMERCIAL_FEATURE_ROWS.filter((row) => row.availability === availability);
}
