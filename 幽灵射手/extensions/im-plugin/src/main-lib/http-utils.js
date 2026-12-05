'use strict';
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.postData = exports.encodeParams = void 0;
const path_1 = __importDefault(require("path"));
const request_1 = __importDefault(require("request"));
module.paths.push(path_1.default.join(Editor.App.path, './node_modules'));
const md5_1 = __importDefault(require("md5"));
const query_string_1 = __importDefault(require("query-string"));
const translate_1 = require("../common-lib/translate");
const dialog_1 = require("../common-lib/dialog");
let sessionExpiredWarnShown = false;
function encodeParams(params) {
    function getCompleteParams(params) {
        const fixedParams = {
            plugin_id: '1026',
            lang: Editor.I18n.getLanguage(),
            client_type: 1,
            version: Editor.App.version,
            cc_version: Editor.App.version,
            cs_require: '3x',
        };
        return Object.assign({}, params, fixedParams);
    }
    function getParamsSign(stringifiedParams) {
        const pluginSecret = 'fc81d0f39ca8157f9fb6324912aa2cf3573a5a41';
        return md5_1.default(stringifiedParams + '&' + pluginSecret);
    }
    const completeParams = getCompleteParams(params);
    const stringifiedParams = query_string_1.default.stringify(completeParams);
    completeParams.sign = getParamsSign(stringifiedParams);
    return completeParams;
}
exports.encodeParams = encodeParams;
function postData(url, data) {
    return new Promise((resolve, reject) => {
        try {
            request_1.default.post({
                url: url,
                json: true,
                form: data,
                agentOptions: {
                    ciphers: 'ALL',
                },
            }, (err, res, body) => {
                if (!err && res.statusCode === 200) {
                    if (body.status) {
                        if (body.status === 0) {
                            sessionExpiredWarnShown = false;
                        }
                        else if (body.status === 406) {
                            if (!sessionExpiredWarnShown) {
                                dialog_1.info(translate_1.tr('session-expired'), {
                                    title: translate_1.tr('info-title'),
                                });
                                sessionExpiredWarnShown = true;
                            }
                        }
                    }
                    resolve(body);
                }
                else if (!err) {
                    reject({
                        res,
                        body,
                    });
                }
                else {
                    reject({
                        err,
                    });
                }
            });
        }
        catch (e) {
            reject({
                err: e,
            });
        }
    });
}
exports.postData = postData;

//# sourceMappingURL=http-utils.js.map
