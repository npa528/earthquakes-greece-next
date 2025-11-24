import { parseStringPromise } from "xml2js";
import { URL_PARAMS, GREECE_BOUNDS, NOA_ENDPOINT } from "./config";
import { Quake } from "@/src/types/quake";

export function buildNOAUrl(start: Date, end: Date): URL {
  const url = new URL(
    `${NOA_ENDPOINT.HTTPS}://${NOA_ENDPOINT.BASEURL}/${NOA_ENDPOINT.PATH_FDSNWS}/${NOA_ENDPOINT.PATH_EVENT}/${NOA_ENDPOINT.PATH_1}/${NOA_ENDPOINT.PATH_QUERY}`
  );

  url.searchParams.set(URL_PARAMS.STARTTIME, start.toISOString());
  url.searchParams.set(URL_PARAMS.ENDTIME, end.toISOString());
  url.searchParams.set(URL_PARAMS.MINLAT, GREECE_BOUNDS.MINLAT_GREECE);
  url.searchParams.set(URL_PARAMS.MAXLAT, GREECE_BOUNDS.MAXLAT_GREECE);
  url.searchParams.set(URL_PARAMS.MINLONG, GREECE_BOUNDS.MINLONG_GREECE);
  url.searchParams.set(URL_PARAMS.MAXLONG, GREECE_BOUNDS.MAXLONG_GREECE);
  url.searchParams.set("format", "xml");

  return url;
}

function pickFirst<T>(value: T | T[] | undefined | null): T | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

export async function parseQuakeML(xml: string): Promise<Quake[]> {
  const data = await parseStringPromise(xml, {
    explicitArray: false,
    mergeAttrs: false
  });

  // FDSNWS QuakeML usually uses q:quakeml as root
  const quakeml =
    (data && (data["q:quakeml"] || data.quakeml || data.QuakeML)) || data;

  const eventParameters =
    quakeml?.eventParameters ||
    quakeml?.["eventParameters"] ||
    quakeml?.eventparameters;

  if (!eventParameters) return [];

  let events: any = eventParameters.event || eventParameters["event"];
  if (!events) return [];

  if (!Array.isArray(events)) {
    events = [events];
  }

  const quakes: Quake[] = events
    .map((event: any) => {
      const id: string = event?.$?.publicID || event?.publicID || "";

      const descField = event?.description;
      let description = "";
      if (typeof descField === "string") {
        description = descField;
      } else if (Array.isArray(descField)) {
        const first = pickFirst(descField);
        description =
          (first && (first.text || first.value || first["#text"])) || "";
      } else if (descField) {
        description =
          descField.text || descField.value || descField["#text"] || "";
      }

      const magnitudeContainer =
        event?.magnitude ||
        (Array.isArray(event?.magnitude) ? event.magnitude[0] : undefined);
      const magnitudeValue =
        magnitudeContainer?.mag?.value ??
        magnitudeContainer?.value ??
        magnitudeContainer?.mag ??
        magnitudeContainer;
      const magnitude = Number(magnitudeValue);

      const origin =
        event?.origin ||
        (Array.isArray(event?.origin) ? event.origin[0] : undefined) ||
        {};

      const latitudeValue =
        origin?.latitude?.value ?? origin?.latitude ?? origin?.lat;
      const longitudeValue =
        origin?.longitude?.value ?? origin?.longitude ?? origin?.lon;
      const depthValue = origin?.depth?.value ?? origin?.depth;

      const latitude = Number(latitudeValue);
      const longitude = Number(longitudeValue);
      const depthKm =
        depthValue != null && depthValue !== ""
          ? Number(depthValue) / 1000
          : null;

      const timeValue = origin?.time?.value ?? origin?.time ?? "";
      const time =
        typeof timeValue === "string"
          ? timeValue
          : timeValue?.[0] || new Date().toISOString();

      const type = event?.type || "earthquake";

      if (
        !id ||
        Number.isNaN(magnitude) ||
        Number.isNaN(latitude) ||
        Number.isNaN(longitude)
      ) {
        return null;
      }

      return {
        id,
        description,
        magnitude,
        latitude,
        longitude,
        depthKm,
        time,
        type
      } as Quake;
    })
    .filter((q: Quake | null): q is Quake => q !== null);

  return quakes;
}
