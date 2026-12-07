"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTransRequestOptionsInterceptor = void 0;
const generate_sign_1 = require("../utils/generate-sign");
const config_1 = require("./config");
const createTransRequestOptionsInterceptor = (client) => async (option) => {
    const clientConfig = client.config;
    const app_key = (clientConfig === null || clientConfig === void 0 ? void 0 : clientConfig.app_key) || config_1.ClientConfiguration.globalConfig.app_key;
    const app_secret = (clientConfig === null || clientConfig === void 0 ? void 0 : clientConfig.app_secret) || config_1.ClientConfiguration.globalConfig.app_secret;
    const timestamp = Math.floor(Date.now() / 1000);
    if (!app_key) {
        throw new Error("app_key is required");
    }
    if (!app_secret) {
        throw new Error("app_secret is required");
    }
    option.qs = {
        timestamp,
        app_key,
        ...option.qs,
    };
    if (option.qs) {
        const newQs = Object.create(null);
        for (const key in option.qs) {
            if (Object.prototype.hasOwnProperty.call(option.qs, key)) {
                const element = option.qs[key];
                // Treat null/undefined as absent before both signing and sending.
                // request otherwise encodes them as empty values, unlike the signer.
                if (element === null || element === undefined) {
                    continue;
                }
                if (Array.isArray(element)) {
                    newQs[key] = element.join(",");
                }
                else {
                    newQs[key] = element;
                }
            }
        }
        option.qs = newQs;
    }
    option.headers = {
        "Content-Type": "application/json",
        'User-Agent': 'sdk_node/1.0.0',
        // "x-tts-access-token": access_token,
        ...option.headers,
    };
    option.qs["sign"] = (0, generate_sign_1.generateSign)(option, app_secret);
    if (Object.prototype.hasOwnProperty.call(option.qs, "__proto__")) {
        // request.qs copies into {} when the URI has no query. Seed the managed
        // sign parameter so it parses a dictionary instead; qs uses plainObjects,
        // while Node's native querystring parser already returns such a dictionary.
        // request then overwrites the same sign key and keeps every business key.
        if (!("uri" in option) || typeof option.uri !== "string") {
            throw new Error("special query parameters require the generated URI");
        }
        const uri = new URL(option.uri);
        uri.searchParams.set("sign", option.qs["sign"]);
        option.uri = uri.toString();
        option.qsParseOptions = { ...option.qsParseOptions, plainObjects: true };
    }
    return;
};
exports.createTransRequestOptionsInterceptor = createTransRequestOptionsInterceptor;
//# sourceMappingURL=create-trans-request-options.js.map