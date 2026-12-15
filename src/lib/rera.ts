import type { CityName } from "./types";

export interface ReraPortalInfo {
  authority: string;
  url: string;
  tip: string;
}

export const CITY_RERA_PORTALS: Record<CityName, ReraPortalInfo[]> = {
  Bengaluru: [
    {
      authority: "Karnataka RERA (K-RERA)",
      url: "https://rera.karnataka.gov.in/viewAllProjects",
      tip: "Verify builder completion status, OC/CC, and sanctioned plan before buying.",
    },
  ],
  Mumbai: [
    {
      authority: "MahaRERA (Maharashtra)",
      url: "https://maharerait.maharashtra.gov.in/search-project-list",
      tip: "Check registered project ID, agent RERA number, and litigation history.",
    },
  ],
  Pune: [
    {
      authority: "MahaRERA (Pune / Maharashtra)",
      url: "https://maharerait.maharashtra.gov.in/search-project-list",
      tip: "Cross-check possession timelines, phase approvals, and broker registration.",
    },
  ],
  "Delhi NCR": [
    {
      authority: "Haryana RERA (Gurugram)",
      url: "https://haryanarera.gov.in/",
      tip: "Verify Gurugram towers and licensed builder registrations.",
    },
    {
      authority: "UP-RERA (Noida / Ghaziabad)",
      url: "https://www.up-rera.in/projects",
      tip: "Check Noida/Greater Noida/Indirapuram project compliance.",
    },
  ],
  Hyderabad: [
    {
      authority: "Telangana RERA (TG-RERA)",
      url: "https://rera.telangana.gov.in/",
      tip: "Check Hyderabad project approvals and registered real estate agents.",
    },
  ],
};
