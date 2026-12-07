import crypto from "crypto";
import localVarRequest from "request";
import qs from "qs";
import querystring from "querystring";
const excludeKeys = ["access_token", "sign"] as const;
const oasJSONBodySigning = Symbol.for("tiktokshop.open.sdk_nodejs.oasJSONBodySigning");
export const generateSign = (
  requestOption: localVarRequest.Options,
  app_secret: string
) => {
  let signString = "";
  // step1: Extract all query parameters excluding sign and access_token. Reorder the parameter keys in alphabetical order:
  const params = requestOption.qs || {};
  const sortedParams = Object.keys(params)
    .filter((key) => !excludeKeys.includes(key as any))
    .sort()
    .map((key) => ({ key, value: params[key] }));
  //step2: Concatenate all the parameters in the format {key}{value}:
  const paramString = sortedParams
    .map(({ key, value }) => `${key}${value}`)
    .join("");

  signString += paramString;

  //step3: Append the string from Step 2 to the API request path:
// @ts-ignore
  const pathname = new URL(requestOption!.uri!||'').pathname;

  signString = `${pathname}${paramString}`;

  //step4: If the request header content_type is not multipart/form-data, append the API request body to the string from Step 3:
  const useJSONBodySigning = (requestOption as any)[oasJSONBodySigning] === true &&
    requestOption.json === true;
  if (useJSONBodySigning) {
    let contentType: string | undefined;
    for (const name of Object.keys(requestOption.headers || {})) {
      if (name.toLowerCase() === "content-type") {
        contentType = String(requestOption.headers![name]);
      }
    }
    // Match request 2.88.2's public form encoding rules. Snapshot once so
    // custom encoders/getters cannot change the body between signing and send.
    if (requestOption.form && !requestOption.formData) {
      const form = requestOption.form;
      const options = requestOption.qsStringifyOptions || {};
      let body: string;
      if (typeof form === "string") {
        body = form;
      } else if (requestOption.useQuerystring) {
        body = querystring.stringify(form, (options as any).sep || undefined,
          (options as any).eq || undefined, options as any);
      } else {
        body = qs.stringify(form, options);
      }
      requestOption.body = body.replace(/[!'()*]/g,
        (c: string) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
      delete requestOption.form;
      // request.form() normally overrides JSON Content-Type. Once form is
      // removed we must preserve that override and JSON response decoding.
      if (!/^application\/x-www-form-urlencoded\b/.test(contentType || "")) {
        contentType = "application/x-www-form-urlencoded";
      }
      const headers = requestOption.headers || (requestOption.headers = {});
      for (const name of Object.keys(headers)) {
        if (name.toLowerCase() === "content-type") delete headers[name];
      }
      headers["content-type"] = contentType;
    }
    const mediaType = contentType?.split(";", 1)[0].trim().toLowerCase();
    // request's json:true serializes every supplied value, including false,
    // zero, empty strings/arrays and null, even for text/plain. Form bodies
    // use request's RFC3986 escaping instead; multipart is excluded by protocol.
    if (requestOption.formData) {
      // request owns multipart encoding and streams; protocol excludes it.
    } else if (/^application\/x-www-form-urlencoded\b/.test(contentType || "") &&
        requestOption.body !== undefined) {
      if (typeof requestOption.body !== "string") {
        throw new Error("Unsupported form request body for signing");
      }
      const body = requestOption.body.replace(/[!'()*]/g,
        (c: string) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
      requestOption.body = body;
      signString += body;
    } else if (mediaType !== "multipart/form-data" &&
        requestOption.body !== undefined) {
      const replacer = typeof requestOption.jsonReplacer === "function"
        ? requestOption.jsonReplacer : undefined;
      const body = JSON.stringify(requestOption.body, replacer);
      if (body === undefined) {
        throw new Error("Unsupported JSON request body for signing");
      }
      // Normalize the snapshot's key order before signing the bytes request
      // will serialize. Original getters/toJSON/replacer run only once, while
      // request retains JSON response decoding.
      requestOption.body = JSON.parse(body);
      requestOption.jsonReplacer = undefined;
      signString += JSON.stringify(requestOption.body);
    }
  } else if (
    requestOption.headers?.["content_type"] !== "multipart/form-data" &&
    requestOption.body &&
    Object.keys(requestOption.body).length
  ) {
    const body = JSON.stringify(requestOption.body);
    signString += body;
  }

  //step5: Wrap the string generated in Step 4 with the app_secret:
  signString = `${app_secret}${signString}${app_secret}`;

  //step6: Encode your wrapped string using HMAC-SHA256:
  const hmac = crypto.createHmac("sha256", app_secret);
  hmac.update(signString);
  const sign = hmac.digest("hex");

  return sign;
};
