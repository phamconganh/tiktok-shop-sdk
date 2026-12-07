"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateSign = void 0;
const crypto_1 = __importDefault(require("crypto"));
const qs_1 = __importDefault(require("qs"));
const querystring_1 = __importDefault(require("querystring"));
const excludeKeys = ["access_token", "sign"];
const oasJSONBodySigning = Symbol.for("tiktokshop.open.sdk_nodejs.oasJSONBodySigning");
const generateSign = (requestOption, app_secret) => {
    var _a;
    let signString = "";
    // step1: Extract all query parameters excluding sign and access_token. Reorder the parameter keys in alphabetical order:
    const params = requestOption.qs || {};
    const sortedParams = Object.keys(params)
        .filter((key) => !excludeKeys.includes(key))
        .sort()
        .map((key) => ({ key, value: params[key] }));
    //step2: Concatenate all the parameters in the format {key}{value}:
    const paramString = sortedParams
        .map(({ key, value }) => `${key}${value}`)
        .join("");
    signString += paramString;
    //step3: Append the string from Step 2 to the API request path:
    // @ts-ignore
    const pathname = new URL(requestOption.uri || '').pathname;
    signString = `${pathname}${paramString}`;
    //step4: If the request header content_type is not multipart/form-data, append the API request body to the string from Step 3:
    const useJSONBodySigning = requestOption[oasJSONBodySigning] === true &&
        requestOption.json === true;
    if (useJSONBodySigning) {
        let contentType;
        for (const name of Object.keys(requestOption.headers || {})) {
            if (name.toLowerCase() === "content-type") {
                contentType = String(requestOption.headers[name]);
            }
        }
        // Match request 2.88.2's public form encoding rules. Snapshot once so
        // custom encoders/getters cannot change the body between signing and send.
        if (requestOption.form && !requestOption.formData) {
            const form = requestOption.form;
            const options = requestOption.qsStringifyOptions || {};
            let body;
            if (typeof form === "string") {
                body = form;
            }
            else if (requestOption.useQuerystring) {
                body = querystring_1.default.stringify(form, options.sep || undefined, options.eq || undefined, options);
            }
            else {
                body = qs_1.default.stringify(form, options);
            }
            requestOption.body = body.replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
            delete requestOption.form;
            // request.form() normally overrides JSON Content-Type. Once form is
            // removed we must preserve that override and JSON response decoding.
            if (!/^application\/x-www-form-urlencoded\b/.test(contentType || "")) {
                contentType = "application/x-www-form-urlencoded";
            }
            const headers = requestOption.headers || (requestOption.headers = {});
            for (const name of Object.keys(headers)) {
                if (name.toLowerCase() === "content-type")
                    delete headers[name];
            }
            headers["content-type"] = contentType;
        }
        const mediaType = contentType === null || contentType === void 0 ? void 0 : contentType.split(";", 1)[0].trim().toLowerCase();
        // request's json:true serializes every supplied value, including false,
        // zero, empty strings/arrays and null, even for text/plain. Form bodies
        // use request's RFC3986 escaping instead; multipart is excluded by protocol.
        if (requestOption.formData) {
            // request owns multipart encoding and streams; protocol excludes it.
        }
        else if (/^application\/x-www-form-urlencoded\b/.test(contentType || "") &&
            requestOption.body !== undefined) {
            if (typeof requestOption.body !== "string") {
                throw new Error("Unsupported form request body for signing");
            }
            const body = requestOption.body.replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
            requestOption.body = body;
            signString += body;
        }
        else if (mediaType !== "multipart/form-data" &&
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
    }
    else if (((_a = requestOption.headers) === null || _a === void 0 ? void 0 : _a["content_type"]) !== "multipart/form-data" &&
        requestOption.body &&
        Object.keys(requestOption.body).length) {
        const body = JSON.stringify(requestOption.body);
        signString += body;
    }
    //step5: Wrap the string generated in Step 4 with the app_secret:
    signString = `${app_secret}${signString}${app_secret}`;
    //step6: Encode your wrapped string using HMAC-SHA256:
    const hmac = crypto_1.default.createHmac("sha256", app_secret);
    hmac.update(signString);
    const sign = hmac.digest("hex");
    return sign;
};
exports.generateSign = generateSign;
//# sourceMappingURL=generate-sign.js.map