export const URL_PARAMS = {
  STARTTIME: "starttime",
  ENDTIME: "endtime",
  MINLAT: "minlatitude",
  MAXLAT: "maxlatitude",
  MINLONG: "minlongitude",
  MAXLONG: "maxlongitude",
  LAST_HOURS_DEFAULT: 6
} as const;

export const GREECE_BOUNDS = {
  MINLAT_GREECE: "32.959351844878924",
  MAXLAT_GREECE: "41.978012322308516",
  MINLONG_GREECE: "18.966053991350208",
  MAXLONG_GREECE: "30.497690731896405"
} as const;

export const NOA_ENDPOINT = {
  HTTPS: "https",
  BASEURL: "eida.gein.noa.gr",
  PATH_FDSNWS: "fdsnws",
  PATH_EVENT: "event",
  PATH_1: "1",
  PATH_QUERY: "query"
} as const;
